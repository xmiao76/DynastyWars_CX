export const MEDALS = [
  { name: 'Line Breaker', condition: 'Hit two enemies with one thrown soldier.' },
  { name: 'Deck Tactician', condition: 'Defeat two enemies with one barrel explosion.' },
  { name: 'Steady Nerve', condition: 'Defeat Yu Jin without taking damage on the command deck.' },
] as const;

export const RANKS = [
  { name: 'D', score: 0 },
  { name: 'C', score: 5000 },
  { name: 'B', score: 7100 },
  { name: 'A', score: 8500 },
  { name: 'S', score: 8900 },
] as const;

export interface Best {
  score: number;
  ticks: number;
}

interface Data {
  muted: boolean;
  medals: boolean[];
  bests: Record<string, Best>;
}

function validBest(value: unknown): value is Best {
  return !!value && typeof value === 'object' && 'score' in value && 'ticks' in value &&
    Number.isFinite(value.score) && Number.isFinite(value.ticks) && Number(value.score) >= 0 && Number(value.ticks) >= 0;
}

export class Records {
  private data: Data = { muted: false, medals: [false, false, false], bests: {} };

  constructor(private readonly storage?: Pick<Storage, 'getItem' | 'setItem'>) {
    try {
      const saved = JSON.parse(storage?.getItem('red-cliffs-ablaze-v1') ?? '{}');
      if (typeof saved.muted === 'boolean') this.data.muted = saved.muted;
      if (Array.isArray(saved.medals)) this.data.medals = MEDALS.map((_, index) => saved.medals[index] === true);
      if (saved.bests && typeof saved.bests === 'object') {
        for (const [key, value] of Object.entries(saved.bests)) {
          if (/^(arcade|remix-\d+)$/.test(key) && validBest(value)) this.data.bests[key] = value;
        }
      }
    } catch {
      // The in-memory defaults cover blocked storage and invalid records.
    }
  }

  static browser() {
    try {
      return new Records(window.localStorage);
    } catch {
      return new Records();
    }
  }

  get muted() { return this.data.muted; }
  get medals() { return [...this.data.medals]; }

  toggleMute() {
    this.data.muted = !this.data.muted;
    this.save();
    return this.data.muted;
  }

  best(seed?: number) {
    return this.data.bests[this.key(seed)];
  }

  finish(result: Best, medals: boolean[], continues: number, seed?: number) {
    const previous = this.best(seed);
    const eligible = seed !== undefined || continues === 0;
    const improved = eligible && (!previous || result.score > previous.score ||
      result.score === previous.score && result.ticks < previous.ticks);
    if (improved) this.data.bests[this.key(seed)] = result;
    this.data.medals = this.data.medals.map((earned, index) => earned || medals[index]);
    this.save();
    return improved;
  }

  private key(seed?: number) { return seed === undefined ? 'arcade' : 'remix-' + seed; }

  private save() {
    try {
      this.storage?.setItem('red-cliffs-ablaze-v1', JSON.stringify(this.data));
    } catch {
      // Current-session retries and preferences still work.
    }
  }
}
