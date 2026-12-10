import type { Role } from './combat';

type Regular = Exclude<Role, 'hero' | 'boss'>;
type Entry = readonly [role: Regular, x: number, y: number, delay?: number];

export type PropKind = 'crate' | 'barrel' | 'bun' | 'chicken';
type Placement = readonly [kind: PropKind, x: number, y: number];

export interface Deck {
  name: string;
  chinese: string;
  tip: string;
  back: number;
  front: number;
  waves: Entry[][];
  props: Placement[];
  fire?: readonly (readonly [x: number, y: number])[];
  mast?: readonly [x: number, y: number];
}

export const DECKS: Deck[] = [
  {
    name: 'Prow', chinese: '船首', tip: 'Close the distance. Press J to strike.',
    back: 421, front: 643,
    waves: [
      [['sword', 720, 543]],
      [['sword', 1030, 506], ['sword', 1090, 520, 36]],
      [['sword', 991, 540], ['sword', 1090, 548, 14], ['sword', 1112, 575, 37]],
    ],
    props: [['crate', 512, 601], ['bun', 680, 604]],
  },
  {
    name: 'Gangplank', chinese: '连舟桥', tip: 'Step out of a spearman’s lane before the thrust.',
    back: 452, front: 611,
    waves: [
      [['spear', 1030, 534], ['sword', 1123, 498, 82]],
      [['sword', 410, 544], ['spear', 293, 539, 14], ['spear', 202, 550, 31]],
      [['sword', 1100, 607], ['spear', 1080, 536, 45]],
    ],
    props: [],
  },
  {
    name: 'Archer Deck', chinese: '弓阵甲板', tip: 'Break the oil barrel when enemies gather around it.',
    back: 419, front: 644,
    waves: [
      [['archer', 1156, 490], ['sword', 1030, 530, 42], ['sword', 1090, 554, 56]],
      [['spear', 1027, 574], ['sword', 990, 556, 14], ['sword', 1086, 557, 24]],
      [['archer', 180, 477], ['spear', 251, 512, 40]],
    ],
    props: [['barrel', 805, 545], ['crate', 785, 620]],
  },
  {
    name: 'Burning Deck', chinese: '火船', tip: 'Watch the spreading shadow. Keep clear of the falling mast.',
    back: 418, front: 646,
    waves: [
      [['sword', 1040, 555], ['spear', 1126, 558, 56]],
      [['brute', 1125, 584], ['sword', 988, 475, 51], ['archer', 1180, 485, 89]],
      [['sword', 196, 472], ['spear', 1030, 572, 35], ['archer', 1150, 569, 76]],
    ],
    props: [['chicken', 778, 619]],
    fire: [[364, 443], [935, 626]],
    mast: [727, 535],
  },
  {
    name: 'Flagship Foredeck', chinese: '旗舰前甲板', tip: 'Punish the brute after its swing. A large heal lies ahead.',
    back: 408, front: 647,
    waves: [
      [['sword', 864, 565], ['brute', 1043, 569, 70], ['archer', 1157, 470, 91]],
      [['spear', 165, 499], ['sword', 1081, 571, 40], ['archer', 1191, 602, 71]],
      [['brute', 1071, 543], ['spear', 199, 480, 52]],
    ],
    props: [['chicken', 1142, 553]],
  },
  {
    name: 'Command Deck', chinese: '指挥甲板', tip: 'Yu Jin commits to a lane. Sidestep and punish the recovery.',
    back: 410, front: 648,
    waves: [],
    props: [],
  },
];

export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ state >>> 15, state | 1);
    mixed ^= mixed + Math.imul(mixed ^ mixed >>> 7, mixed | 61);
    return ((mixed ^ mixed >>> 14) >>> 0) / 0x100000000;
  };
}

const VARIANTS = [
  [{ flipFrom: 1, lanes: [24, -33, 21], propShift: -20 }, { flipFrom: 2, lanes: [-22, 35, -41], propShift: 28 }],
  [{ flipFrom: 1, lanes: [-39, 20, 43], propShift: -121 }, { flipFrom: 2, lanes: [41, -32, 16], propShift: 116 }],
  [{ flipFrom: 2, lanes: [27, -29, 28], propShift: -102 }, { flipFrom: 1, lanes: [-24, 26, -29], propShift: 26 }],
  [{ flipFrom: 1, lanes: [50, -40, 40], propShift: -126 }, { flipFrom: 2, lanes: [-49, 53, -41], propShift: -52 }],
];

export function route(seed?: number): Deck[] {
  if (seed === undefined) return structuredClone(DECKS);
  const roll = seeded(seed);
  return DECKS.map((deck, index) => {
    if (index === 0 || index === 5) return structuredClone(deck);
    const variant = VARIANTS[index - 1][Math.floor(roll() * 2)];
    return {
      ...structuredClone(deck),
      waves: deck.waves.map((wave, waveIndex) => wave.map(([role, x, y, delay]) => [
        role,
        waveIndex === variant.flipFrom ? 1280 - x : x,
        Math.max(deck.back + 12, Math.min(deck.front - 12, y + variant.lanes[waveIndex])),
        delay,
      ])),
      props: deck.props.map(([kind, x, y]) => [kind, x + variant.propShift, y]),
    };
  });
}
