export interface Sound {
  /** Ricavato dal nome del file: è la chiave dello sblocco sul telefono. */
  id: string;
  url: string;
  name: string;
  weight: number;
  volume: number;
  rarity: string;
  color: string;
}

/** Estrae un suono in proporzione al peso, evitando di ripetere l'ultimo. */
export function pick(sounds: Sound[], lastId?: string): Sound {
  const pool = sounds.length > 1 ? sounds.filter((s) => s.id !== lastId) : sounds;
  let x = Math.random() * pool.reduce((sum, s) => sum + s.weight, 0);
  return pool.find((s) => (x -= s.weight) < 0) ?? pool[pool.length - 1]!;
}
