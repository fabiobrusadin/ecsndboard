import type { Sound } from "./sound";

const KEY = "ec-soundboard:sbloccati";

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return []; // navigazione privata o dati rovinati: si riparte da zero
  }
}

// Conserva anche gli id non più presenti: un suono disattivato e poi riattivato resta sbloccato.
const ids = read();

/** Restituisce true se il suono è nuovo. */
export function unlock(sound: Sound): boolean {
  if (ids.includes(sound.id)) return false;
  ids.push(sound.id);
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Senza memoria lo sblocco vale fino alla chiusura della pagina.
  }
  return true;
}

/** I suoni sbloccati, dal più recente. */
export function unlocked(sounds: Sound[]): Sound[] {
  return ids.flatMap((id) => sounds.find((s) => s.id === id) ?? []).reverse();
}
