import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { extname, resolve } from "node:path";
import type { Plugin } from "vite";
import { parse } from "yaml";
import type { Sound } from "./src/sound";

const ID = "virtual:suoni";
const TYPES: Record<string, string> = { ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav" };

type Entry = Sound & { path: string };
type Row = Record<string, unknown>;

const LEVELS = ["1", "2", "3", "4", "5"]; // 1 il più comune, 5 il più raro

const isRow = (v: unknown): v is Row => typeof v === "object" && v !== null && !Array.isArray(v);
const hash = (data: string | Buffer) => createHash("sha256").update(data).digest("hex").slice(0, 10);

/** Legge e controlla suoni.yaml. Raccoglie tutti gli errori, così si correggono in una volta. */
export function readSounds(root: string): { sounds: Entry[]; firstId?: string; warnings: string[] } {
  const yaml = resolve(root, "suoni.yaml");
  const dir = resolve(root, "suoni");
  const errors: string[] = [];
  const warnings: string[] = [];

  let doc: unknown;
  try {
    doc = parse(readFileSync(yaml, "utf8"));
  } catch (e) {
    throw new Error(`suoni.yaml non si legge: ${(e as Error).message}`);
  }
  const levels = isRow(doc) && isRow(doc.rarita) ? doc.rarita : {};
  const rows = isRow(doc) && Array.isArray(doc.suoni) ? (doc.suoni as unknown[]) : [];
  if (!Object.keys(levels).length) errors.push("manca la sezione «rarita»");
  else for (const n of LEVELS) if (!(n in levels)) errors.push(`rarità ${n}: manca, i livelli devono essere cinque, da 1 a 5`);
  if (!rows.length) errors.push("manca la sezione «suoni», o è vuota");

  const known = (row: Row, keys: string[], where: string) => {
    for (const k of Object.keys(row)) if (!keys.includes(k)) errors.push(`${where}: proprietà «${k}» sconosciuta (ammesse: ${keys.join(", ")})`);
  };
  const weight = (v: unknown, where: string) => {
    if (typeof v !== "number" || !Number.isFinite(v) || v <= 0) errors.push(`${where}: «peso» deve essere un numero maggiore di 0, con il punto per i decimali`);
    return v as number;
  };
  const text = (v: unknown, key: string, where: string) => {
    if (typeof v !== "string" || !v.trim()) errors.push(`${where}: manca «${key}», o non è un testo`);
    return String(v ?? "").trim();
  };

  for (const [key, level] of Object.entries(levels)) {
    const where = `rarità ${key}`;
    if (!LEVELS.includes(key)) { errors.push(`${where}: non ammessa, i livelli vanno da 1 a 5`); continue; }
    if (!isRow(level)) { errors.push(`${where}: servono nome, peso e colore`); continue; }
    known(level, ["nome", "peso", "colore"], where);
    text(level.nome, "nome", where);
    weight(level.peso, where);
    if (!/^#[0-9a-f]{6}$/i.test(String(level.colore))) errors.push(`${where}: «colore» deve essere come "#3fc9a0", tra virgolette`);
  }

  // Confronto esatto dei nomi: il Mac ignora le maiuscole, un server di solito no.
  const onDisk = existsSync(dir) ? readdirSync(dir).map((f) => f.normalize("NFC")) : [];
  const seen = new Set<string>();
  const sounds: Entry[] = [];

  rows.forEach((row, i) => {
    let where = `suono n. ${i + 1}`;
    if (!isRow(row)) return void errors.push(`${where}: servono almeno file, nome e rarita`);
    const file = text(row.file, "file", where).normalize("NFC");
    if (file) where += ` (${file})`;
    known(row, ["file", "nome", "rarita", "peso", "volume", "attivo"], where);
    const name = text(row.nome, "nome", where);
    const valid = typeof row.rarita === "number" && LEVELS.includes(String(row.rarita));
    if (!valid) errors.push(`${where}: «rarita» deve essere un numero intero da 1 (comune) a 5 (rarissimo)`);
    const level = valid ? levels[String(row.rarita)] : undefined;
    if (row.peso !== undefined) weight(row.peso, where);
    const volume = row.volume ?? 1;
    if (typeof volume !== "number" || !(volume >= 0 && volume <= 2)) errors.push(`${where}: «volume» deve essere un numero da 0 a 2`);
    if (row.attivo !== undefined && typeof row.attivo !== "boolean") errors.push(`${where}: «attivo» deve essere true o false`);
    if (file) {
      if (seen.has(file)) errors.push(`${where}: il file compare due volte`);
      seen.add(file);
      if (!TYPES[extname(file).toLowerCase()]) errors.push(`${where}: formato non ammesso, usa mp3, m4a o wav`);
      else if (!onDisk.includes(file)) errors.push(`${where}: il file non c'è nella cartella suoni/`);
    }
    if (row.attivo === false || !isRow(level)) return;
    sounds.push({
      id: hash(file), url: "", name, path: resolve(dir, file), volume: volume as number,
      weight: (row.peso ?? level.peso) as number, rarity: String(level.nome), color: String(level.colore),
    });
  });

  // Facoltativo: senza «primo», anche la prima pressione è casuale.
  const first = isRow(doc) ? doc.primo : undefined;
  let firstId: string | undefined;
  if (first !== undefined && first !== null) {
    const file = String(first).normalize("NFC");
    firstId = sounds.find((s) => s.id === hash(file))?.id;
    if (!seen.has(file)) errors.push(`primo: «${file}» non è tra i suoni elencati, scrivi il nome del file (per esempio ${[...seen][0] ?? "molla.mp3"})`);
    else if (!firstId && !errors.length) errors.push(`primo: «${file}» ha «attivo: false», quindi non può partire`);
  }

  if (rows.length && !errors.length && !sounds.length) errors.push("nessun suono è attivo");
  if (errors.length) throw new Error(`suoni.yaml va corretto:\n${errors.map((e) => `  - ${e}`).join("\n")}\n`);
  for (const f of onDisk) if (TYPES[extname(f).toLowerCase()] && !seen.has(f)) warnings.push(`suoni/${f} non è in suoni.yaml: non finirà nell'app`);
  return { sounds, firstId, warnings };
}

/** Espone i suoni all'app come "virtual:suoni" e pubblica i file con nomi anonimi. */
export function suoni(): Plugin {
  let root = "";
  let dev = false;
  return {
    name: "suoni",
    configResolved(config) {
      root = config.root;
      dev = config.command === "serve";
    },
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return;
      const { sounds, firstId, warnings } = readSounds(root);
      warnings.forEach((w) => this.warn(w));
      const list = sounds.map(({ path, ...sound }) => {
        const ext = extname(path).toLowerCase();
        if (dev) return { ...sound, url: `/@suoni/${sound.id}` };
        const source = readFileSync(path);
        const fileName = `sounds/${hash(source)}${ext}`;
        this.emitFile({ type: "asset", fileName, source });
        return { ...sound, url: `./${fileName}` };
      });
      return `export const SOUNDS = ${JSON.stringify(list)};\nexport const FIRST_ID = ${JSON.stringify(firstId) ?? "undefined"};`;
    },
    configureServer(server) {
      const watched = [resolve(root, "suoni.yaml"), resolve(root, "suoni")];
      server.watcher.add(watched);
      server.watcher.on("all", (_event, path) => {
        if (!watched.some((w) => path === w || path.startsWith(`${w}/`) || path.startsWith(`${w}\\`))) return;
        const mod = server.moduleGraph.getModuleById(`\0${ID}`);
        if (mod) server.moduleGraph.invalidateModule(mod);
        server.ws.send({ type: "full-reload" });
      });
      server.middlewares.use("/@suoni", (req, res, next) => {
        const id = req.url?.split("?")[0]?.slice(1);
        try {
          const sound = readSounds(root).sounds.find((s) => s.id === id);
          if (!sound) return next();
          res.setHeader("Content-Type", TYPES[extname(sound.path).toLowerCase()]!);
          res.end(readFileSync(sound.path));
        } catch (e) {
          next(e);
        }
      });
    },
  };
}
