// ============================================================
// Kiwi Dash — детерминированный seeded RNG (mulberry32)
// Один seed -> одинаковая трасса у всех игроков и (в будущем) у сервера.
// ============================================================

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a хэш строки даты UTC -> 32-битный seed. */
export function dailySeed(d: Date): number {
  const s = `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Номер выпуска: дней с релиза (2026-06-16) + 1. */
export function dailyNumber(d: Date): number {
  const start = Date.UTC(2026, 5, 16);
  const today = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.floor((today - start) / 86400000) + 1;
}
