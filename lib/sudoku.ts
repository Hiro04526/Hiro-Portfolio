// Sudoku engine: infinite, deterministic levels with mixed variant rules.
// Every generated puzzle is proven to have exactly one solution.
//
// Rules (on top of classic row / column / box):
//   diagonal   both main diagonals hold 1-9 once
//   antiknight cells a chess knight's move apart can't match
//   killer     dashed cages: digits sum to the cage total, no repeats
//   thermo     digits strictly increase from the bulb to the tip

export type Rule = "diagonal" | "antiknight" | "killer" | "thermo";
export type Cage = { cells: number[]; sum: number };
export type Constraints = {
  diagonal: boolean;
  antiknight: boolean;
  cages: Cage[];
  thermos: number[][];
};
export type Puzzle = {
  level: number;
  rules: Rule[];
  givens: number[]; // 0 = empty
  solution: number[];
  cages: Cage[];
  thermos: number[][];
};

export const RULE_INFO: Record<Rule | "classic", { label: string; text: string }> = {
  classic: { label: "Classic", text: "Put 1–9 once in every row, column and 3×3 box." },
  diagonal: { label: "Diagonal", text: "Both long diagonals also hold 1–9 once." },
  antiknight: { label: "Anti-knight", text: "Cells a chess knight's move apart can't match." },
  killer: { label: "Killer", text: "Dashed cages: digits add up to the small number and never repeat." },
  thermo: { label: "Thermo", text: "Digits rise from the round bulb to the tip of the thermometer." },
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

function shuffle<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const FULL = 0x1ff;
const MIN_SUM = [0, 1, 3, 6, 10, 15, 21, 28, 36, 45];
const MAX_SUM = [0, 9, 17, 24, 30, 35, 39, 42, 44, 45];

function pop(m: number): number {
  m = m - ((m >> 1) & 0x5555);
  m = (m & 0x3333) + ((m >> 2) & 0x3333);
  m = (m + (m >> 4)) & 0x0f0f;
  return (m + (m >> 8)) & 0x1f;
}

const rowOf = (i: number) => Math.floor(i / 9);
const colOf = (i: number) => i % 9;
const boxOf = (i: number) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);

export const KNIGHT: number[][] = Array.from({ length: 81 }, (_, i) => {
  const r = rowOf(i);
  const c = colOf(i);
  const out: number[] = [];
  for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr < 9 && cc >= 0 && cc < 9) out.push(rr * 9 + cc);
  }
  return out;
});

// ---------- solver ----------

class Solver {
  grid = new Int8Array(81);
  rowM = new Uint16Array(9);
  colM = new Uint16Array(9);
  boxM = new Uint16Array(9);
  d1 = 0;
  d2 = 0;
  cageOf = new Int16Array(81).fill(-1);
  cageUsed: Uint16Array;
  cageCur: Int16Array;
  cageRem: Int8Array;
  thermoOf = new Int16Array(81).fill(-1);
  thermoPos = new Int8Array(81);
  nodes = 0;
  aborted = false;
  count = 0;
  sols: number[][] = [];

  constructor(
    private cons: Constraints,
    private nodeLimit: number,
    private deadline: number
  ) {
    const nc = cons.cages.length;
    this.cageUsed = new Uint16Array(nc);
    this.cageCur = new Int16Array(nc);
    this.cageRem = new Int8Array(nc);
    cons.cages.forEach((cg, ci) => {
      this.cageRem[ci] = cg.cells.length;
      for (const cell of cg.cells) this.cageOf[cell] = ci;
    });
    cons.thermos.forEach((t, ti) => {
      t.forEach((cell, pos) => {
        this.thermoOf[cell] = ti;
        this.thermoPos[cell] = pos;
      });
    });
  }

  private place(i: number, d: number) {
    const b = 1 << (d - 1);
    const r = rowOf(i);
    const c = colOf(i);
    this.grid[i] = d;
    this.rowM[r] |= b;
    this.colM[c] |= b;
    this.boxM[boxOf(i)] |= b;
    if (this.cons.diagonal) {
      if (r === c) this.d1 |= b;
      if (r + c === 8) this.d2 |= b;
    }
    const ci = this.cageOf[i];
    if (ci >= 0) {
      this.cageUsed[ci] |= b;
      this.cageCur[ci] += d;
      this.cageRem[ci]--;
    }
  }

  private unplace(i: number) {
    const d = this.grid[i];
    const b = 1 << (d - 1);
    const r = rowOf(i);
    const c = colOf(i);
    this.grid[i] = 0;
    this.rowM[r] &= ~b;
    this.colM[c] &= ~b;
    this.boxM[boxOf(i)] &= ~b;
    if (this.cons.diagonal) {
      if (r === c) this.d1 &= ~b;
      if (r + c === 8) this.d2 &= ~b;
    }
    const ci = this.cageOf[i];
    if (ci >= 0) {
      this.cageUsed[ci] &= ~b;
      this.cageCur[ci] -= d;
      this.cageRem[ci]++;
    }
  }

  private cand(i: number): number {
    const r = rowOf(i);
    const c = colOf(i);
    let m = FULL & ~(this.rowM[r] | this.colM[c] | this.boxM[boxOf(i)]);
    if (this.cons.diagonal) {
      if (r === c) m &= ~this.d1;
      if (r + c === 8) m &= ~this.d2;
    }
    if (this.cons.antiknight) {
      for (const k of KNIGHT[i]) {
        const v = this.grid[k];
        if (v) m &= ~(1 << (v - 1));
      }
    }
    if (!m) return 0;

    const ci = this.cageOf[i];
    if (ci >= 0) {
      m &= ~this.cageUsed[ci];
      const rem = this.cageRem[ci];
      const need = this.cons.cages[ci].sum - this.cageCur[ci];
      if (rem === 1) {
        m &= need >= 1 && need <= 9 ? 1 << (need - 1) : 0;
      } else {
        let mm = m;
        while (mm) {
          const low = mm & -mm;
          mm ^= low;
          const d = 32 - Math.clz32(low);
          const left = need - d;
          if (left < MIN_SUM[rem - 1] || left > MAX_SUM[rem - 1]) m &= ~low;
        }
      }
      if (!m) return 0;
    }

    const ti = this.thermoOf[i];
    if (ti >= 0) {
      const t = this.cons.thermos[ti];
      const pos = this.thermoPos[i];
      const L = t.length;
      let lo = pos + 1;
      let hi = 9 - (L - 1 - pos);
      for (let k = 0; k < L; k++) {
        if (k === pos) continue;
        const v = this.grid[t[k]];
        if (!v) continue;
        if (k < pos) lo = Math.max(lo, v + (pos - k));
        else hi = Math.min(hi, v - (k - pos));
      }
      if (lo > hi) return 0;
      m &= ((1 << hi) - 1) & ~((1 << (lo - 1)) - 1);
    }
    return m;
  }

  /** Place the givens; false if they already contradict each other. */
  load(givens: number[]): boolean {
    for (let i = 0; i < 81; i++) {
      const d = givens[i];
      if (!d) continue;
      if (!(this.cand(i) & (1 << (d - 1)))) return false;
      this.place(i, d);
    }
    return true;
  }

  run(limit: number, rng: (() => number) | null, record: boolean) {
    this.rec(limit, rng, record);
  }

  private rec(limit: number, rng: (() => number) | null, record: boolean) {
    if (this.aborted) return;
    this.nodes++;
    if (this.nodes > this.nodeLimit) {
      this.aborted = true;
      return;
    }
    if ((this.nodes & 127) === 0 && performance.now() > this.deadline) {
      this.aborted = true;
      return;
    }

    let best = -1;
    let bestM = 0;
    let bestC = 10;
    for (let i = 0; i < 81; i++) {
      if (this.grid[i]) continue;
      const m = this.cand(i);
      const c = pop(m);
      if (c === 0) return;
      if (c < bestC) {
        best = i;
        bestM = m;
        bestC = c;
        if (c === 1) break;
      }
    }
    if (best < 0) {
      this.count++;
      if (record) this.sols.push(Array.from(this.grid));
      return;
    }

    const digits: number[] = [];
    for (let d = 1; d <= 9; d++) if (bestM & (1 << (d - 1))) digits.push(d);
    if (rng) shuffle(digits, rng);
    for (const d of digits) {
      this.place(best, d);
      this.rec(limit, rng, record);
      this.unplace(best);
      if (this.count >= limit || this.aborted) return;
    }
  }
}

function isUnique(cons: Constraints, givens: number[], deadline: number): boolean {
  const s = new Solver(cons, 5000, deadline);
  if (!s.load(givens)) return false;
  s.run(2, null, false);
  return s.count === 1 && !s.aborted;
}

/** Counts solutions (up to `limit`) of a puzzle. Used for verification. */
export function countSolutions(cons: Constraints, givens: number[], limit = 2, nodeLimit = 2_000_000) {
  const s = new Solver(cons, nodeLimit, Infinity);
  if (!s.load(givens)) return { count: 0, aborted: false };
  s.run(limit, null, false);
  return { count: s.count, aborted: s.aborted };
}

function fillSolution(cons: Constraints, rng: () => number): number[] | null {
  for (let attempt = 0; attempt < 25; attempt++) {
    const s = new Solver(cons, 30000, Infinity);
    s.run(1, rng, true);
    if (s.sols.length) return s.sols[0];
  }
  return null;
}

// ---------- constraint builders (derived from the solution) ----------

function makeCages(sol: number[], rng: () => number, coverage: number): Cage[] {
  const owner = new Array<number>(81).fill(-1);
  const cages: Cage[] = [];
  let covered = 0;
  for (const start of shuffle([...Array(81).keys()], rng)) {
    if (covered >= coverage * 81) break;
    if (owner[start] >= 0) continue;
    const cells = [start];
    const used = new Set([sol[start]]);
    const goal = 2 + Math.floor(rng() * 3); // 2-4 cells
    while (cells.length < goal) {
      const opts: number[] = [];
      for (const cell of cells) {
        const r = rowOf(cell);
        const c = colOf(cell);
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr < 0 || rr > 8 || cc < 0 || cc > 8) continue;
          const n = rr * 9 + cc;
          if (owner[n] < 0 && !cells.includes(n) && !used.has(sol[n]) && !opts.includes(n)) opts.push(n);
        }
      }
      if (!opts.length) break;
      const pick = opts[Math.floor(rng() * opts.length)];
      cells.push(pick);
      used.add(sol[pick]);
    }
    if (cells.length < 2) continue;
    cells.sort((a, b) => a - b);
    cells.forEach((cell) => (owner[cell] = cages.length));
    cages.push({ cells, sum: cells.reduce((t, cell) => t + sol[cell], 0) });
    covered += cells.length;
  }
  return cages;
}

function makeThermos(sol: number[], rng: () => number, want: number): number[][] {
  const taken = new Set<number>();
  const thermos: number[][] = [];
  for (let attempt = 0; attempt < 80 && thermos.length < want; attempt++) {
    const start = Math.floor(rng() * 81);
    if (taken.has(start)) continue;
    const path = [start];
    const goal = 3 + Math.floor(rng() * 4); // 3-6 cells
    while (path.length < goal) {
      const cur = path[path.length - 1];
      const r = rowOf(cur);
      const c = colOf(cur);
      const opts: number[] = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const rr = r + dr;
          const cc = c + dc;
          if (rr < 0 || rr > 8 || cc < 0 || cc > 8) continue;
          const n = rr * 9 + cc;
          if (!taken.has(n) && !path.includes(n) && sol[n] > sol[cur]) opts.push(n);
        }
      }
      if (!opts.length) break;
      path.push(opts[Math.floor(rng() * opts.length)]);
    }
    if (path.length < 3) continue;
    path.forEach((cell) => taken.add(cell));
    thermos.push(path);
  }
  return thermos;
}

// ---------- level plan ----------

export function planFor(level: number): { rules: Rule[]; target: number } {
  const lvl = Math.max(1, Math.floor(level));
  if (lvl <= 3) return { rules: [], target: [42, 38, 34][lvl - 1] };
  const pool: Rule[] = ["diagonal", "thermo", "killer", "antiknight"];
  if (lvl <= 7) return { rules: [pool[lvl - 4]], target: 30 };

  const rng = mulberry32(lvl * 104729 + 17);
  let k = lvl < 20 ? 2 : 3;
  if (lvl >= 30 && rng() < 0.25) k++;
  if (lvl >= 24 && rng() < 0.25) k--;
  k = Math.max(2, Math.min(4, k));
  const picked = shuffle([...pool], rng).slice(0, k);
  const target = Math.max(17, Math.min(30, 33 - 2 * k - Math.floor(lvl / 8)));
  return { rules: pool.filter((r) => picked.includes(r)), target };
}

// ---------- generator ----------

export function generatePuzzle(level: number, budgetMs = 500): Puzzle {
  const lvl = Math.max(1, Math.floor(level));
  const plan = planFor(lvl);
  const rng = mulberry32(lvl * 7919 + 12345);
  let rules = [...plan.rules];

  // 1. a full valid grid under the global rules (retry without anti-knight if that ever fails)
  let solution: number[] | null = null;
  while (!solution) {
    solution = fillSolution(
      { diagonal: rules.includes("diagonal"), antiknight: rules.includes("antiknight"), cages: [], thermos: [] },
      rng
    );
    if (!solution) {
      if (rules.includes("antiknight")) rules = rules.filter((r) => r !== "antiknight");
      else if (rules.includes("diagonal")) rules = rules.filter((r) => r !== "diagonal");
      else throw new Error("could not generate a grid");
    }
  }

  // 2. cages and thermometers read off the solution
  const cages = rules.includes("killer") ? makeCages(solution, rng, 0.55 + rng() * 0.2) : [];
  const thermos = rules.includes("thermo") ? makeThermos(solution, rng, 3 + Math.floor(rng() * 3)) : [];
  const cons: Constraints = {
    diagonal: rules.includes("diagonal"),
    antiknight: rules.includes("antiknight"),
    cages,
    thermos,
  };

  // 3. remove givens one at a time, keeping the solution unique
  const givens = [...solution];
  const deadline = performance.now() + budgetMs;
  let clues = 81;
  for (const i of shuffle([...Array(81).keys()], rng)) {
    if (clues <= plan.target || performance.now() > deadline) break;
    const keep = givens[i];
    givens[i] = 0;
    if (isUnique(cons, givens, deadline)) clues--;
    else givens[i] = keep;
  }

  return { level: lvl, rules, givens, solution, cages, thermos };
}

// ---------- conflict detection for the UI ----------

export function findConflicts(
  rules: Rule[],
  cages: Cage[],
  thermos: number[][],
  vals: number[]
): boolean[] {
  const bad = new Array<boolean>(81).fill(false);
  const dup = (cells: number[]) => {
    const seen = new Map<number, number>();
    for (const c of cells) {
      const v = vals[c];
      if (!v) continue;
      const prev = seen.get(v);
      if (prev !== undefined) {
        bad[c] = true;
        bad[prev] = true;
      } else seen.set(v, c);
    }
  };

  for (let u = 0; u < 9; u++) {
    dup(Array.from({ length: 9 }, (_, k) => u * 9 + k));
    dup(Array.from({ length: 9 }, (_, k) => k * 9 + u));
    const br = Math.floor(u / 3) * 3;
    const bc = (u % 3) * 3;
    dup(Array.from({ length: 9 }, (_, k) => (br + Math.floor(k / 3)) * 9 + bc + (k % 3)));
  }
  if (rules.includes("diagonal")) {
    dup(Array.from({ length: 9 }, (_, k) => k * 10));
    dup(Array.from({ length: 9 }, (_, k) => k * 8 + 8));
  }
  if (rules.includes("antiknight")) {
    for (let i = 0; i < 81; i++) {
      if (!vals[i]) continue;
      for (const k of KNIGHT[i]) {
        if (vals[k] === vals[i]) {
          bad[i] = true;
          bad[k] = true;
        }
      }
    }
  }
  for (const cg of cages) {
    dup(cg.cells);
    const filled = cg.cells.filter((c) => vals[c]);
    const sum = filled.reduce((t, c) => t + vals[c], 0);
    if ((filled.length === cg.cells.length && sum !== cg.sum) || sum > cg.sum) {
      for (const c of filled) bad[c] = true;
    }
  }
  for (const t of thermos) {
    for (let k = 1; k < t.length; k++) {
      const a = vals[t[k - 1]];
      const b = vals[t[k]];
      if (a && b && b <= a) {
        bad[t[k - 1]] = true;
        bad[t[k]] = true;
      }
    }
  }
  return bad;
}
