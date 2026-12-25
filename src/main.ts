import "@fontsource-variable/figtree";
import { registerSW } from "virtual:pwa-register";
import { FIRST_ID, SOUNDS } from "virtual:suoni";
import { hold, isReady, load, play, ready, wake, warmUp, type Clip, type Playback } from "./audio";
import { Aura } from "./aura";
import { pick, type Sound } from "./sound";
import "./style.css";
import { unlock, unlocked } from "./unlocked";

const $ = <T extends Element = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const big = $<HTMLButtonElement>("#big");
const list = $("#list");
const count = $("#count");
const status = $("#status");
const pages = [...document.querySelectorAll<HTMLButtonElement>("nav button")];

const PLAY = '<path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l11-6.8a1 1 0 0 0 0-1.8l-11-6.8a1 1 0 0 0-1.5.9z"/>';
const SPIN = '<path class="spin" style="transform-box:view-box;transform-origin:center" d="M12 4a8 8 0 1 1-8 8"/>';
const STOP = '<rect x="5" y="5" width="14" height="14" rx="2.5"/>';

let current: { sound: Sound; playback?: Playback } | undefined;
let lastId: string | undefined;
// Il suono scelto per la prima pressione: vale una volta per apertura dell'app.
let opening = SOUNDS.find((s) => s.id === FIRST_ID);

const aura = new Aura($<HTMLCanvasElement>("#aura"), big, () => {
  if (current?.playback) row(current.sound)?.style.setProperty("--progress", String(current.playback.progress()));
});
aura.color = getComputedStyle(big).getPropertyValue("--color").trim();

const row = (sound: Sound) => list.querySelector<HTMLButtonElement>(`[data-id="${sound.id}"]`);

function setBig(state: "idle" | "loading" | "playing" | "error"): void {
  big.dataset.state = state;
  // aria-disabled e non disabled, che farebbe perdere il fuoco a chi usa la tastiera.
  big.setAttribute("aria-disabled", String(state === "loading"));
  big.setAttribute(
    "aria-label",
    state === "playing" ? "Ferma il suono" : state === "loading" ? "Caricamento" : state === "error" ? "Riprova" : "Fai partire un suono a caso",
  );
}

function setRow(sound: Sound, state: "idle" | "loading" | "playing"): void {
  const button = row(sound);
  if (!button) return;
  button.setAttribute("aria-pressed", String(state === "playing"));
  button.querySelector("svg")!.innerHTML = { idle: PLAY, loading: SPIN, playing: STOP }[state];
  button.style.setProperty("--progress", "0");
}

function stop(): void {
  if (!current) return;
  const { sound, playback } = current;
  current = undefined;
  playback?.stop();
  aura.stop();
  setRow(sound, "idle");
  rest();
}

function fail(): void {
  setBig("error");
  status.textContent = "Il suono non è stato caricato. Controlla la rete e riprova.";
}

/** A riposo il bottone è attivo solo se ha un suono pronto; altrimenti mostra il caricamento. */
function rest(): void {
  if (current) return;
  if (available()) return setBig("idle");
  setBig("loading");
  load(opening ?? queue[0]!).then(rest, () => {
    if (!current && !available()) fail();
  });
}

async function start(sound: Sound, onStarted?: () => void): Promise<void> {
  wake(); // prima di ogni attesa: vale come risposta al tocco
  stop();
  const mine: NonNullable<typeof current> = (current = { sound });
  let clip: Clip | undefined = ready(sound); // di norma è già pronto e parte in questo istante
  if (!clip) {
    setBig("loading");
    setRow(sound, "loading");
    try {
      clip = await load(sound);
    } catch (error) {
      console.error(error);
      if (current !== mine) return;
      stop();
      fail();
      return;
    }
    if (current !== mine) return; // nel frattempo è stato fermato o sostituito
  }
  mine.playback = play(clip, sound.volume, () => {
    if (current === mine) stop();
  });
  onStarted?.();
  lastId = sound.id;
  prepareNext();
  big.style.setProperty("--color", sound.color);
  aura.color = sound.color;
  aura.start();
  setBig("playing");
  navigator.vibrate?.(15);
  const isNew = unlock(sound);
  if (isNew) {
    renderList();
    count.animate?.([{ scale: 1 }, { scale: 1.3 }, { scale: 1 }], { duration: 500, easing: "cubic-bezier(.16,1,.3,1)" });
  }
  setRow(sound, "playing");
  status.textContent = isNew ? `Nuovo suono sbloccato: ${sound.name}, ${sound.rarity}.` : `${sound.name}, ${sound.rarity}.`;
}

function renderList(): void {
  const found = unlocked(SOUNDS);
  list.replaceChildren(
    ...found.map((sound) => {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.id = sound.id;
      button.setAttribute("aria-pressed", "false");
      button.style.setProperty("--color", sound.color);
      button.innerHTML = `<span class="dot"><svg viewBox="0 0 24 24" aria-hidden="true">${PLAY}</svg></span><span class="name"></span><span class="rarity"></span>`;
      button.querySelector(".name")!.textContent = sound.name;
      button.querySelector(".rarity")!.textContent = sound.rarity;
      button.onclick = () => (current?.sound === sound ? stop() : void start(sound));
      item.append(button);
      return item;
    }),
  );
  const missing = SOUNDS.length - found.length;
  count.textContent = `${found.length}/${SOUNDS.length}`;
  count.parentElement!.setAttribute("aria-label", `Suoni sbloccati: ${found.length} di ${SOUNDS.length}`);
  $("#rest").textContent = !found.length
    ? "Ancora niente. Premi il bottone: ogni suono che esce resta qui."
    : missing > 1 ? `Ne mancano ${missing}.` : missing ? "Ne manca uno." : "Li hai trovati tutti.";
}

// I prossimi due suoni sono estratti in anticipo: mentre ne ascolti uno, i successivi sono già pronti.
const queue: Sound[] = [];

function fillQueue(): void {
  while (queue.length < 2) queue.push(pick(SOUNDS, queue.at(-1)?.id ?? opening?.id ?? lastId));
}

function prepareNext(): void {
  fillQueue();
  hold(opening ? [opening, ...queue] : queue);
}

const others = () => SOUNDS.filter((s) => s.id !== lastId && isReady(s));
const available = () => (opening ? isReady(opening) : isReady(queue[0]!) || others().length > 0);

function next(): Sound {
  // Il primo può coincidere con un suono appena riascoltato dall'elenco, o non essere ancora pronto.
  if (queue[0]!.id === lastId || (!isReady(queue[0]!) && isReady(queue[1]!))) queue.reverse();
  if (isReady(queue[0]!) || !others().length) return queue.shift()!;
  return pick(others()); // rete lenta: meglio un suono già pronto che un'attesa
}

big.onclick = () => {
  if (big.dataset.state === "loading") return;
  if (current) return stop();
  // Si consuma solo quando parte davvero: dopo un errore di rete il tocco seguente lo riprova.
  if (opening) void start(opening, () => (opening = undefined));
  else void start(next());
};

pages.forEach((tab) => {
  tab.onclick = () => {
    for (const other of pages) {
      if (other === tab) other.setAttribute("aria-current", "page");
      else other.removeAttribute("aria-current");
      $(`#${other.dataset.page}`).hidden = other !== tab;
    }
  };
});

const offlineReady = () => ($("#offline").hidden = false);

/** Il primo suono ha tutta la rete per sé; il resto si scarica dopo, in sottofondo. */
async function boot(): Promise<void> {
  renderList();
  fillQueue();
  rest();
  await load(opening ?? queue[0]!).catch(() => {});
  prepareNext();
  void warmUp(SOUNDS);
  registerSW({ immediate: true, onOfflineReady: offlineReady });
  // Visite successive: il service worker controlla già la pagina.
  if (navigator.serviceWorker?.controller) offlineReady();
}
void boot();

// Riprende gli scaricamenti saltati senza rete.
addEventListener("online", () => {
  rest();
  void warmUp(SOUNDS).then(rest);
});
