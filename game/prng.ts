/**
 * Deterministic PRNG utilities (Mulberry32 + FNV-1a seed hash)
 * with optional serializable internal state cursor for exact save/reload fidelity.
 */

export function hashSeedString(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface SeededRng {
  next: () => number;
  int: (min: number, maxInclusive: number) => number;
  pick: <T>(arr: readonly T[]) => T;
  chance: (probability: number) => boolean;
  shuffle: <T>(arr: readonly T[]) => T[];
  getState: () => number;
}

export function createRng(seed: string, initialState?: number): SeededRng {
  let state =
    typeof initialState === 'number' && Number.isFinite(initialState)
      ? initialState | 0
      : hashSeedString(seed) || 0x9e3779b9;

  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const int = (min: number, maxInclusive: number): number => {
    if (maxInclusive <= min) return min;
    return min + Math.floor(next() * (maxInclusive - min + 1));
  };

  const pick = <T>(arr: readonly T[]): T => {
    return arr[Math.floor(next() * arr.length)];
  };

  const chance = (probability: number): boolean => next() < probability;

  const shuffle = <T>(arr: readonly T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  const getState = (): number => state;

  return {next, int, pick, chance, shuffle, getState};
}

const SEED_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateRandomSeed(): string {
  const part = (len: number) => {
    let s = '';
    for (let i = 0; i < len; i++) {
      s += SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
    }
    return s;
  };
  return `DRFT-${part(4)}`;
}

export function normalizeSeed(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return cleaned.length >= 3 ? cleaned.slice(0, 16) : generateRandomSeed();
}
