import type { Sound } from "./sound";

// iPhone: riproduce anche con l'interruttore silenzioso attivo.
const nav = navigator as Navigator & { audioSession?: { type: string } };
if (nav.audioSession) nav.audioSession.type = "playback";

const ctx = new AudioContext();
const analyser = ctx.createAnalyser();
analyser.fftSize = 2048;
analyser.smoothingTimeConstant = 0.72;
analyser.minDecibels = -82;
analyser.maxDecibels = -18;
analyser.connect(ctx.destination);
const bins = new Uint8Array(analyser.frequencyBinCount);

/** Un suono decodificato, pronto a partire nell'istante del tocco. */
export interface Clip {
  buffer: AudioBuffer;
  /** Secondi di silenzio iniziale da saltare. */
  lead: number;
}

// Tre stati: file scaricato (compresso, leggero), clip pronta (decodificata, circa 11 MB
// per 30 secondi stereo), clip trattenuta. Oltre il limite escono le meno recenti.
const LIMIT = 64 * 1024 * 1024;
const files = new Map<string, ArrayBuffer>();
const clips = new Map<string, Clip>();
const loading = new Map<string, Promise<Clip>>();
const fetching = new Map<string, Promise<ArrayBuffer>>();
let held = new Set<string>();

const bytes = ({ buffer }: Clip) => buffer.length * buffer.numberOfChannels * 4;
const used = () => [...clips.values()].reduce((sum, clip) => sum + bytes(clip), 0);

/** Esegue `job` una volta sola per suono, anche se richiesto più volte insieme. */
function once<T>(jobs: Map<string, Promise<T>>, id: string, job: () => Promise<T>): Promise<T> {
  let running = jobs.get(id);
  if (!running) {
    running = job().finally(() => jobs.delete(id));
    jobs.set(id, running);
  }
  return running;
}

async function download(sound: Sound): Promise<ArrayBuffer> {
  return (
    files.get(sound.id) ??
    once(fetching, sound.id, async () => {
      const res = await fetch(sound.url);
      if (!res.ok) throw new Error(`${res.status} ${sound.url}`);
      const file = await res.arrayBuffer();
      files.set(sound.id, file);
      return file;
    })
  );
}

/** Il silenzio in testa al file si sentirebbe come un ritardo del bottone. */
function leadingSilence(buffer: AudioBuffer): number {
  let first = buffer.length;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < first; i++) if (Math.abs(data[i]!) > 0.003) first = i; // circa -50 dB
  }
  return first === buffer.length ? 0 : Math.max(0, first / buffer.sampleRate - 0.005);
}

/** La clip, se è già pronta. */
export function ready(sound: Sound): Clip | undefined {
  const clip = clips.get(sound.id);
  if (clip) {
    clips.delete(sound.id); // torna in fondo: usata più di recente
    clips.set(sound.id, clip);
  }
  return clip;
}

export const isReady = (sound: Sound) => clips.has(sound.id);

export async function load(sound: Sound): Promise<Clip> {
  return (
    ready(sound) ??
    once(loading, sound.id, async () => {
      const file = await download(sound);
      const buffer = await ctx.decodeAudioData(file.slice(0)); // decodeAudioData svuota il buffer
      const clip = { buffer, lead: leadingSilence(buffer) };
      clips.set(sound.id, clip);
      for (const id of [...clips.keys()]) {
        if (used() <= LIMIT) break;
        if (id !== sound.id && !held.has(id)) clips.delete(id);
      }
      return clip;
    })
  );
}

/** Prepara subito questi suoni e li tiene pronti finché non cambia l'elenco. */
export function hold(sounds: Sound[]): void {
  held = new Set(sounds.map((s) => s.id));
  for (const sound of sounds) void load(sound).catch(() => {}); // senza rete si ritenta al tocco
}

/** Scarica tutti i suoni, uno alla volta, e ne decodifica finché c'è spazio. */
export async function warmUp(sounds: Sound[]): Promise<void> {
  for (const sound of sounds) {
    try {
      if (used() < LIMIT * 0.8) await load(sound);
      else await download(sound);
    } catch {
      // Un file mancante non deve fermare gli altri.
    }
  }
}

/** Va chiamata dentro il tocco: iOS sospende l'audio e lo riattiva solo così. */
export function wake(): void {
  void ctx.resume();
}

export interface Playback {
  progress(): number;
  stop(): void;
}

export function play({ buffer, lead }: Clip, volume: number, onEnd: () => void): Playback {
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  gain.gain.value = volume;
  source.connect(gain).connect(analyser);
  source.onended = onEnd;
  const start = ctx.currentTime;
  source.start(0, lead);
  return {
    progress: () => Math.min(1, (ctx.currentTime - start) / (buffer.duration - lead)),
    stop() {
      source.onended = null;
      gain.gain.setTargetAtTime(0, ctx.currentTime, 0.015); // sfuma, per non sentire lo scatto
      source.stop(ctx.currentTime + 0.08);
    },
  };
}

const LOW = 110; // Hz
const SPAN = 64; // fino a circa 7 kHz

/** Riempie `out` con lo spettro attuale, dai bassi agli acuti, valori da 0 a 1. */
export function spectrum(out: Float32Array): void {
  analyser.getByteFrequencyData(bins);
  const hz = ctx.sampleRate / analyser.fftSize;
  for (let i = 0; i < out.length; i++) {
    const from = (LOW * SPAN ** (i / out.length)) / hz;
    const to = Math.max(from + 1, (LOW * SPAN ** ((i + 1) / out.length)) / hz);
    let peak = 0;
    for (let j = Math.floor(from); j < to; j++) peak = Math.max(peak, bins[j] ?? 0);
    out[i] = Math.min(1, (peak / 255) ** 1.5 * (0.9 + (0.5 * i) / out.length)); // compensa gli acuti
  }
}
