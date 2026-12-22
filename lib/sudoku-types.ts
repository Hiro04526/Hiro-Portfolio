// Shared types, rule text and small helpers for the Sudoku engine.

export type Rule =
  | "killer"
  | "arrow"
  | "thermo"
  | "palindrome"
  | "whisper"
  | "between"
  | "lockout"
  | "kropki"
  | "consecutive"
  | "greaterthan"
  | "xv"
  | "diagonal"
  | "antiking"
  | "antiknight"
  | "nonconsecutive"
  | "evenodd"
  | "windoku"
  | "renban"
  | "zipper"
  | "sandwich"
  | "littlekiller"
  | "equalsum"
  | "quadruple";

/** Display order (matches the list the game is based on). */
export const ALL_RULES: Rule[] = [
  "killer",
  "arrow",
  "thermo",
  "palindrome",
  "whisper",
  "between",
  "lockout",
  "kropki",
  "consecutive",
  "greaterthan",
  "xv",
  "diagonal",
  "antiking",
  "antiknight",
  "nonconsecutive",
  "evenodd",
  "windoku",
  "renban",
  "zipper",
  "sandwich",
  "littlekiller",
  "equalsum",
  "quadruple",
];

/** Rules that change the whole grid (the generator fills the grid under these first). */
export const STRUCTURAL: Rule[] = ["diagonal", "windoku", "antiknight", "antiking", "nonconsecutive"];
export const LINE_RULES: Rule[] = ["thermo", "arrow", "palindrome", "whisper", "renban", "between", "lockout", "zipper"];
export const DENSE_RULES: Rule[] = ["kropki", "consecutive", "xv"];

export type Cage = { cells: number[]; sum: number };
export type Arrow = { bulb: number; path: number[] };
export type Dot = { a: number; b: number; black: boolean };
export type Pair = { a: number; b: number };
export type XVMark = { a: number; b: number; x: boolean };
export type Sandwich = { kind: "row" | "col"; index: number; sum: number };
/** side "right": starts at (index, 8), dir -1 = up-left, +1 = down-left.
 *  side "bottom": starts at (8, index), dir -1 = up-left, +1 = up-right. */
export type LittleKiller = { cells: number[]; sum: number; side: "right" | "bottom"; index: number; dir: -1 | 1 };
export type Quad = { r: number; c: number; digits: number[] };

export type Constraints = {
  rules: Rule[];
  cages: Cage[];
  thermos: number[][];
  arrows: Arrow[];
  palindromes: number[][];
  whispers: number[][];
  betweens: number[][];
  lockouts: number[][];
  renbans: number[][];
  zippers: number[][];
  kropki: Dot[];
  consecutive: Pair[];
  xv: XVMark[];
  greater: Pair[]; // a > b
  parity: number[]; // per cell: 0 none, 1 odd, 2 even
  sandwiches: Sandwich[];
  littleKillers: LittleKiller[];
  quads: Quad[];
  equalSums: number[][][]; // each entry: one line, as its box-runs in path order; every run has the same total
};

export type Puzzle = Constraints & {
  level: number;
  givens: number[]; // 0 = empty
  solution: number[];
  newRule: Rule | null;
};

export function emptyConstraints(rules: Rule[] = []): Constraints {
  return {
    rules,
    cages: [],
    thermos: [],
    arrows: [],
    palindromes: [],
    whispers: [],
    betweens: [],
    lockouts: [],
    renbans: [],
    zippers: [],
    kropki: [],
    consecutive: [],
    xv: [],
    greater: [],
    parity: new Array(81).fill(0),
    sandwiches: [],
    littleKillers: [],
    quads: [],
    equalSums: [],
  };
}

export const RULE_INFO: Record<Rule | "classic", { label: string; text: string }> = {
  classic: { label: "Classic", text: "Put 1–9 once in every row, column and 3×3 box." },
  killer: { label: "Killer", text: "Dashed cages: digits add up to the small number and never repeat." },
  arrow: { label: "Arrow", text: "Digits along an arrow add up to the number in its circle." },
  thermo: { label: "Thermo", text: "Digits rise from the round bulb to the tip of the thermometer." },
  palindrome: { label: "Palindrome", text: "Digits on a grey line read the same in both directions." },
  whisper: { label: "German Whisper", text: "Neighbours on a green line differ by at least 5." },
  between: { label: "Between Line", text: "Digits on the line sit strictly between the two circled end digits." },
  lockout: { label: "Lockout Line", text: "Diamond ends differ by 4 or more; digits between them fall outside that range." },
  kropki: { label: "Kropki", text: "White dot: neighbours differ by 1. Black dot: one is double the other. No dot: neither." },
  consecutive: { label: "Consecutive", text: "A bar joins neighbours that differ by 1. No bar means they don't." },
  greaterthan: { label: "Greater Than", text: "The open side of each sign faces the larger digit." },
  xv: { label: "XV", text: "X: neighbours add to 10. V: neighbours add to 5. No mark: neither." },
  diagonal: { label: "Diagonal", text: "Both long diagonals also hold 1–9 once." },
  antiking: { label: "Anti-King", text: "Cells a chess king's move apart can't match." },
  antiknight: { label: "Anti-Knight", text: "Cells a chess knight's move apart can't match." },
  nonconsecutive: { label: "Non-Consecutive", text: "Touching cells can never hold consecutive digits." },
  evenodd: { label: "Even Odd", text: "Circles hold odd digits and squares hold even digits." },
  windoku: { label: "Windoku", text: "The four tinted windows also hold 1–9 once." },
  renban: { label: "Renban", text: "A pink line holds a run of consecutive digits in any order, no repeats." },
  zipper: { label: "Zipper", text: "On a dashed purple line, pairs of digits equally far from the centre circle add up to the centre digit." },
  sandwich: { label: "Sandwich", text: "The outside clue is the sum of the digits between the 1 and the 9 in that row or column." },
  littlekiller: { label: "Little Killer", text: "The outside clue is the sum of the digits along its arrow's diagonal." },
  equalsum: { label: "Equal Sum", text: "On a dashed blue line, the digits inside each 3×3 box add up to the same total in every box." },
  quadruple: { label: "Quadruple", text: "The digits in a circle all appear among the four cells around it." },
};

// ---------- helpers ----------

export function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const FULL = 0x1ff;
export const ODD = 0x155; // digits 1 3 5 7 9
export const EVEN = 0x0aa; // digits 2 4 6 8
export const MIN_SUM = [0, 1, 3, 6, 10, 15, 21, 28, 36, 45];
export const MAX_SUM = [0, 9, 17, 24, 30, 35, 39, 42, 44, 45];

export const bit = (d: number) => 1 << (d - 1);

/** Mask of digits lo..hi (clipped to 1..9). */
export function rangeMask(lo: number, hi: number): number {
  if (lo < 1) lo = 1;
  if (hi > 9) hi = 9;
  if (lo > hi) return 0;
  return ((1 << hi) - 1) & ~((1 << (lo - 1)) - 1);
}

export function pop(m: number): number {
  m = m - ((m >> 1) & 0x5555);
  m = (m & 0x3333) + ((m >> 2) & 0x3333);
  m = (m + (m >> 4)) & 0x0f0f;
  return (m + (m >> 8)) & 0x1f;
}

export const rowOf = (i: number) => Math.floor(i / 9);
export const colOf = (i: number) => i % 9;
export const boxOf = (i: number) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);

function neighbours(deltas: number[][]): number[][] {
  return Array.from({ length: 81 }, (_, i) => {
    const r = rowOf(i);
    const c = colOf(i);
    const out: number[] = [];
    for (const [dr, dc] of deltas) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < 9 && cc >= 0 && cc < 9) out.push(rr * 9 + cc);
    }
    return out;
  });
}

export const KNIGHT = neighbours([[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]);
export const KING = neighbours([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
export const ORTH = neighbours([[1, 0], [-1, 0], [0, 1], [0, -1]]);
