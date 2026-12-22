// Constraint solver for every Sudoku variant.
//
// Each variant is a `Con`: given a partly filled grid it says which digits a cell may still
// take. A mask must be SOUND (never remove a digit that some valid completion uses) and EXACT
// once every other cell of the constraint is filled (so a finished grid is fully checked).

import {
  Constraints,
  FULL,
  EVEN,
  ODD,
  MIN_SUM,
  MAX_SUM,
  KING,
  KNIGHT,
  ORTH,
  bit,
  boxOf,
  colOf,
  pop,
  rangeMask,
  rowOf,
  shuffle,
} from "./sudoku-types";

export interface Con {
  cells: number[];
  mask(i: number, g: Int8Array): number;
}

// ---------- pair tables ----------

type Tab = number[]; // Tab[v] = digits allowed in this cell when the other cell holds v
const tabCache = new Map<string, [Tab, Tab]>();
function pairTabs(name: string, f: (x: number, y: number) => boolean): [Tab, Tab] {
  let t = tabCache.get(name);
  if (!t) {
    const ta: Tab = new Array(10).fill(FULL);
    const tb: Tab = new Array(10).fill(FULL);
    for (let v = 1; v <= 9; v++) {
      let ma = 0;
      let mb = 0;
      for (let d = 1; d <= 9; d++) {
        if (f(d, v)) ma |= bit(d); // cell a = d, cell b = v
        if (f(v, d)) mb |= bit(d); // cell a = v, cell b = d
      }
      ta[v] = ma;
      tb[v] = mb;
    }
    t = [ta, tb];
    tabCache.set(name, t);
  }
  return t;
}

const isWhite = (x: number, y: number) => Math.abs(x - y) === 1;
const isBlack = (x: number, y: number) => x === 2 * y || y === 2 * x;
const T = {
  white: () => pairTabs("white", isWhite),
  black: () => pairTabs("black", isBlack),
  dotNone: () => pairTabs("dotNone", (x, y) => !isWhite(x, y) && !isBlack(x, y)),
  bar: () => pairTabs("bar", isWhite),
  noBar: () => pairTabs("noBar", (x, y) => !isWhite(x, y)),
  x: () => pairTabs("x", (x, y) => x + y === 10),
  v: () => pairTabs("v", (x, y) => x + y === 5),
  xvNone: () => pairTabs("xvNone", (x, y) => x + y !== 10 && x + y !== 5),
  greater: () => pairTabs("greater", (x, y) => x > y),
  whisper: () => pairTabs("whisper", (x, y) => Math.abs(x - y) >= 5),
};

// ---------- constraint classes ----------

class PairCon implements Con {
  cells: number[];
  constructor(private a: number, private b: number, private tabs: [Tab, Tab]) {
    this.cells = [a, b];
  }
  mask(i: number, g: Int8Array) {
    if (i === this.a) {
      const v = g[this.b];
      return v ? this.tabs[0][v] : FULL;
    }
    const v = g[this.a];
    return v ? this.tabs[1][v] : FULL;
  }
}

/** Digits of other cells may not repeat (diagonals, windoku windows). */
class UnitCon implements Con {
  constructor(public cells: number[]) {}
  mask(i: number, g: Int8Array) {
    let m = FULL;
    for (const c of this.cells) if (c !== i && g[c]) m &= ~bit(g[c]);
    return m;
  }
}

/** Per-cell neighbour rule: mode 0 = can't match, mode 1 = can't be consecutive. */
class NbrCon implements Con {
  cells: number[];
  constructor(i: number, private nbrs: number[], private mode: 0 | 1) {
    this.cells = [i];
  }
  mask(_i: number, g: Int8Array) {
    let m = FULL;
    for (const n of this.nbrs) {
      const v = g[n];
      if (!v) continue;
      if (this.mode === 0) m &= ~bit(v);
      else {
        if (v > 1) m &= ~bit(v - 1);
        if (v < 9) m &= ~bit(v + 1);
      }
    }
    return m;
  }
}

class CageCon implements Con {
  cells: number[];
  constructor(cells: number[], private sum: number) {
    this.cells = cells;
  }
  mask(i: number, g: Int8Array) {
    let used = 0;
    let cur = 0;
    let u = 0;
    for (const c of this.cells) {
      if (c === i) continue;
      const v = g[c];
      if (v) {
        used |= bit(v);
        cur += v;
      } else u++;
    }
    const need = this.sum - cur;
    let m = FULL & ~used;
    if (u === 0) return need >= 1 && need <= 9 ? m & bit(need) : 0;
    for (let d = 1; d <= 9; d++) {
      if (!(m & bit(d))) continue;
      const left = need - d;
      if (left < MIN_SUM[u] || left > MAX_SUM[u]) m &= ~bit(d);
    }
    return m;
  }
}

class ThermoCon implements Con {
  constructor(public cells: number[]) {}
  mask(i: number, g: Int8Array) {
    const t = this.cells;
    const L = t.length;
    const pos = t.indexOf(i);
    let lo = pos + 1;
    let hi = 9 - (L - 1 - pos);
    for (let k = 0; k < L; k++) {
      if (k === pos) continue;
      const v = g[t[k]];
      if (!v) continue;
      if (k < pos) lo = Math.max(lo, v + (pos - k));
      else hi = Math.min(hi, v - (k - pos));
    }
    return rangeMask(lo, hi);
  }
}

class ArrowCon implements Con {
  cells: number[];
  constructor(private bulb: number, private path: number[]) {
    this.cells = [bulb, ...path];
  }
  mask(i: number, g: Int8Array) {
    let fs = 0;
    let u = 0;
    for (const p of this.path) {
      if (p === i) continue;
      const v = g[p];
      if (v) fs += v;
      else u++;
    }
    if (i === this.bulb) return rangeMask(fs + u, fs + 9 * u);
    const b = g[this.bulb];
    if (b) {
      const need = b - fs;
      return rangeMask(need - 9 * u, need - u);
    }
    return rangeMask(1, 9 - fs - u);
  }
}

class PalCon implements Con {
  constructor(public cells: number[]) {}
  mask(i: number, g: Int8Array) {
    const L = this.cells.length;
    const k = this.cells.indexOf(i);
    const mirror = this.cells[L - 1 - k];
    if (mirror === i) return FULL;
    const v = g[mirror];
    return v ? bit(v) : FULL;
  }
}

class RenbanCon implements Con {
  constructor(public cells: number[]) {}
  mask(i: number, g: Int8Array) {
    let used = 0;
    let mn = 10;
    let mx = 0;
    for (const c of this.cells) {
      if (c === i) continue;
      const v = g[c];
      if (v) {
        used |= bit(v);
        if (v < mn) mn = v;
        if (v > mx) mx = v;
      }
    }
    const L = this.cells.length;
    let m = 0;
    for (let d = 1; d <= 9; d++) {
      if (used & bit(d)) continue;
      if (Math.max(mx, d) - Math.min(mn, d) <= L - 1) m |= bit(d);
    }
    return m;
  }
}

class BetweenCon implements Con {
  constructor(public cells: number[]) {}
  mask(i: number, g: Int8Array) {
    const L = this.cells.length;
    const a = this.cells[0];
    const b = this.cells[L - 1];
    if (i === a || i === b) {
      const ve = g[i === a ? b : a];
      let imin = 10;
      let imax = 0;
      let iu = 0;
      for (let k = 1; k < L - 1; k++) {
        const v = g[this.cells[k]];
        if (v) {
          if (v < imin) imin = v;
          if (v > imax) imax = v;
        } else iu++;
      }
      let m = 0;
      for (let d = 1; d <= 9; d++) {
        if (ve) {
          if (d === ve) continue;
          const lo = Math.min(d, ve);
          const hi = Math.max(d, ve);
          if (imin <= imax && (imin <= lo || imax >= hi)) continue;
          if (iu > 0 && hi - lo < 2) continue;
        } else if (imin <= imax && d >= imin && d <= imax) continue;
        m |= bit(d);
      }
      return m;
    }
    const va = g[a];
    const vb = g[b];
    if (va && vb) return rangeMask(Math.min(va, vb) + 1, Math.max(va, vb) - 1);
    if (va || vb) {
      const e = va || vb;
      return rangeMask(e + 1, 8) | rangeMask(2, e - 1);
    }
    return rangeMask(2, 8);
  }
}

class LockoutCon implements Con {
  constructor(public cells: number[]) {}
  mask(i: number, g: Int8Array) {
    const L = this.cells.length;
    const a = this.cells[0];
    const b = this.cells[L - 1];
    if (i === a || i === b) {
      const ve = g[i === a ? b : a];
      let m = FULL;
      if (ve) {
        m = 0;
        for (let d = 1; d <= 9; d++) {
          if (Math.abs(d - ve) < 4) continue;
          const lo = Math.min(d, ve);
          const hi = Math.max(d, ve);
          let ok = true;
          for (let k = 1; k < L - 1; k++) {
            const v = g[this.cells[k]];
            if (v && v >= lo && v <= hi) {
              ok = false;
              break;
            }
          }
          if (ok) m |= bit(d);
        }
      }
      return m;
    }
    const va = g[a];
    const vb = g[b];
    if (va && vb) {
      if (Math.abs(va - vb) < 4) return 0;
      return rangeMask(1, Math.min(va, vb) - 1) | rangeMask(Math.max(va, vb) + 1, 9);
    }
    if (va || vb) return FULL & ~bit(va || vb);
    return FULL;
  }
}

class ZipperCon implements Con {
  constructor(public cells: number[]) {}
  mask(i: number, g: Int8Array) {
    const cs = this.cells;
    const L = cs.length;
    const h = (L - 1) / 2;
    const k = cs.indexOf(i);
    if (k === h) {
      let m = FULL;
      for (let j = 0; j < h; j++) {
        const vp = g[cs[j]];
        const vq = g[cs[L - 1 - j]];
        if (vp && vq) m &= vp + vq <= 9 ? bit(vp + vq) : 0;
        else if (vp || vq) m &= rangeMask((vp || vq) + 1, 9);
      }
      return m;
    }
    const partner = cs[L - 1 - k];
    const vpart = g[partner];
    let target = g[cs[h]];
    if (!target) {
      for (let j = 0; j < h; j++) {
        const p = cs[j];
        const q = cs[L - 1 - j];
        if (p === i || q === i) continue;
        if (g[p] && g[q]) {
          target = g[p] + g[q];
          break;
        }
      }
    }
    if (vpart) return target ? rangeMask(target - vpart, target - vpart) : rangeMask(1, 9 - vpart);
    return target ? rangeMask(target - 9, target - 1) : FULL;
  }
}

class SandwichCon implements Con {
  constructor(public cells: number[], private sum: number) {}
  private feasible(d: number, k: number, g: Int8Array) {
    let p1 = -1;
    let p9 = -1;
    for (let j = 0; j < 9; j++) {
      const v = j === k ? d : g[this.cells[j]];
      if (v === 1) p1 = j;
      else if (v === 9) p9 = j;
    }
    if (p1 < 0 || p9 < 0) return true;
    const lo = Math.min(p1, p9);
    const hi = Math.max(p1, p9);
    let fs = 0;
    let u = 0;
    for (let j = lo + 1; j < hi; j++) {
      const v = j === k ? d : g[this.cells[j]];
      if (v) fs += v;
      else u++;
    }
    return fs + 2 * u <= this.sum && fs + 8 * u >= this.sum;
  }
  mask(i: number, g: Int8Array) {
    const k = this.cells.indexOf(i);
    let m = 0;
    for (let d = 1; d <= 9; d++) if (this.feasible(d, k, g)) m |= bit(d);
    return m;
  }
}

/** Little killer: the cells on a diagonal add up to the clue (repeats allowed). */
class SumCon implements Con {
  constructor(public cells: number[], private sum: number) {}
  mask(i: number, g: Int8Array) {
    let fs = 0;
    let u = 0;
    for (const c of this.cells) {
      if (c === i) continue;
      const v = g[c];
      if (v) fs += v;
      else u++;
    }
    const need = this.sum - fs;
    return rangeMask(need - 9 * u, need - u);
  }
}

class QuadCon implements Con {
  private req: number;
  constructor(public cells: number[], digits: number[]) {
    this.req = digits.reduce((m, d) => m | bit(d), 0);
  }
  mask(i: number, g: Int8Array) {
    let present = 0;
    let u = 0;
    for (const c of this.cells) {
      if (c === i) continue;
      const v = g[c];
      if (v) present |= bit(v);
      else u++;
    }
    const remain = this.req & ~present;
    let m = 0;
    for (let d = 1; d <= 9; d++) if (pop(remain & ~bit(d)) <= u) m |= bit(d);
    return m;
  }
}

/** Several regions that must all share one total. */
class EqualSumCon implements Con {
  cells: number[];
  private groupOf = new Map<number, number>();
  constructor(private groups: number[][]) {
    this.cells = groups.flat();
    groups.forEach((gr, gi) => gr.forEach((c) => this.groupOf.set(c, gi)));
  }
  mask(i: number, g: Int8Array) {
    const mine = this.groupOf.get(i)!;
    let L = 0;
    let H = 99;
    for (let gi = 0; gi < this.groups.length; gi++) {
      if (gi === mine) continue;
      let fs = 0;
      let u = 0;
      for (const c of this.groups[gi]) {
        const v = g[c];
        if (v) fs += v;
        else u++;
      }
      L = Math.max(L, fs + u);
      H = Math.min(H, fs + 9 * u);
    }
    let fs = 0;
    let u = 0;
    for (const c of this.groups[mine]) {
      if (c === i) continue;
      const v = g[c];
      if (v) fs += v;
      else u++;
    }
    let m = 0;
    for (let d = 1; d <= 9; d++) {
      if (fs + d + u <= H && fs + d + 9 * u >= L) m |= bit(d);
    }
    return m;
  }
}

// ---------- building the constraint set ----------

export function buildCons(c: Constraints): { conOf: Con[][]; domain: Uint16Array } {
  const conOf: Con[][] = Array.from({ length: 81 }, () => []);
  const domain = new Uint16Array(81).fill(FULL);
  const add = (con: Con) => {
    for (const cell of con.cells) conOf[cell].push(con);
  };
  const has = (r: string) => (c.rules as string[]).includes(r);

  if (has("diagonal")) {
    add(new UnitCon(Array.from({ length: 9 }, (_, k) => k * 10)));
    add(new UnitCon(Array.from({ length: 9 }, (_, k) => k * 8 + 8)));
  }
  if (has("windoku")) {
    for (const r0 of [1, 5]) {
      for (const c0 of [1, 5]) {
        const cells: number[] = [];
        for (let dr = 0; dr < 3; dr++) for (let dc = 0; dc < 3; dc++) cells.push((r0 + dr) * 9 + c0 + dc);
        add(new UnitCon(cells));
      }
    }
  }
  for (let i = 0; i < 81; i++) {
    if (has("antiknight")) add(new NbrCon(i, KNIGHT[i], 0));
    if (has("antiking")) add(new NbrCon(i, KING[i], 0));
    if (has("nonconsecutive")) add(new NbrCon(i, ORTH[i], 1));
    const p = c.parity[i];
    if (p === 1) domain[i] &= ODD;
    else if (p === 2) domain[i] &= EVEN;
  }
  for (const cg of c.cages) add(new CageCon(cg.cells, cg.sum));
  for (const t of c.thermos) add(new ThermoCon(t));
  for (const a of c.arrows) add(new ArrowCon(a.bulb, a.path));
  for (const p of c.palindromes) add(new PalCon(p));
  for (const w of c.whispers) {
    for (let k = 1; k < w.length; k++) add(new PairCon(w[k - 1], w[k], T.whisper()));
    for (const cell of w) domain[cell] &= ~bit(5);
  }
  for (const b of c.betweens) add(new BetweenCon(b));
  for (const l of c.lockouts) add(new LockoutCon(l));
  for (const r of c.renbans) add(new RenbanCon(r));
  for (const z of c.zippers) {
    add(new ZipperCon(z));
    domain[z[(z.length - 1) / 2]] &= ~bit(1);
  }
  for (const s of c.sandwiches) {
    const cells = Array.from({ length: 9 }, (_, k) => (s.kind === "row" ? s.index * 9 + k : k * 9 + s.index));
    add(new SandwichCon(cells, s.sum));
  }
  for (const lk of c.littleKillers) add(new SumCon(lk.cells, lk.sum));
  for (const q of c.quads) {
    const tl = q.r * 9 + q.c;
    add(new QuadCon([tl, tl + 1, tl + 9, tl + 10], q.digits));
  }
  for (const set of c.equalSums) add(new EqualSumCon(set));
  for (const gt of c.greater) add(new PairCon(gt.a, gt.b, T.greater()));

  // dense pair rules: every touching pair is either marked or must not satisfy the rule
  const pairs: [number, number][] = [];
  for (let r = 0; r < 9; r++) {
    for (let col = 0; col < 9; col++) {
      const a = r * 9 + col;
      if (col < 8) pairs.push([a, a + 1]);
      if (r < 8) pairs.push([a, a + 9]);
    }
  }
  if (has("kropki")) {
    const m = new Map<number, boolean>();
    for (const d of c.kropki) m.set(d.a * 81 + d.b, d.black);
    for (const [a, b] of pairs) {
      const mark = m.get(a * 81 + b);
      add(new PairCon(a, b, mark === undefined ? T.dotNone() : mark ? T.black() : T.white()));
    }
  }
  if (has("consecutive")) {
    const s = new Set(c.consecutive.map((p) => p.a * 81 + p.b));
    for (const [a, b] of pairs) add(new PairCon(a, b, s.has(a * 81 + b) ? T.bar() : T.noBar()));
  }
  if (has("xv")) {
    const m = new Map<number, boolean>();
    for (const d of c.xv) m.set(d.a * 81 + d.b, d.x);
    for (const [a, b] of pairs) {
      const mark = m.get(a * 81 + b);
      add(new PairCon(a, b, mark === undefined ? T.xvNone() : mark ? T.x() : T.v()));
    }
  }
  return { conOf, domain };
}

// ---------- solver ----------

class Solver {
  grid = new Int8Array(81);
  rowM = new Uint16Array(9);
  colM = new Uint16Array(9);
  boxM = new Uint16Array(9);
  conOf: Con[][];
  domain: Uint16Array;
  nodes = 0;
  aborted = false;
  count = 0;
  sols: number[][] = [];

  constructor(cons: Constraints, private nodeLimit: number, private deadline: number) {
    const b = buildCons(cons);
    this.conOf = b.conOf;
    this.domain = b.domain;
  }

  private cand(i: number): number {
    let m = this.domain[i] & ~(this.rowM[rowOf(i)] | this.colM[colOf(i)] | this.boxM[boxOf(i)]);
    if (!m) return 0;
    for (const con of this.conOf[i]) {
      m &= con.mask(i, this.grid);
      if (!m) return 0;
    }
    return m;
  }

  private place(i: number, d: number) {
    const b = bit(d);
    this.grid[i] = d;
    this.rowM[rowOf(i)] |= b;
    this.colM[colOf(i)] |= b;
    this.boxM[boxOf(i)] |= b;
  }

  private unplace(i: number) {
    const b = bit(this.grid[i]);
    this.grid[i] = 0;
    this.rowM[rowOf(i)] &= ~b;
    this.colM[colOf(i)] &= ~b;
    this.boxM[boxOf(i)] &= ~b;
  }

  /** Place the givens; false if they already contradict each other. */
  load(givens: number[]): boolean {
    for (let i = 0; i < 81; i++) {
      const d = givens[i];
      if (!d) continue;
      if (!(this.cand(i) & bit(d))) return false;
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
    if ((this.nodes & 31) === 0 && performance.now() > this.deadline) {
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
    for (let d = 1; d <= 9; d++) if (bestM & bit(d)) digits.push(d);
    if (rng) shuffle(digits, rng);
    for (const d of digits) {
      this.place(best, d);
      this.rec(limit, rng, record);
      this.unplace(best);
      if (this.count >= limit || this.aborted) return;
    }
  }
}

export function isUnique(cons: Constraints, givens: number[], deadline: number, nodeLimit = 5000): boolean {
  const s = new Solver(cons, nodeLimit, deadline);
  if (!s.load(givens)) return false;
  s.run(2, null, false);
  return s.count === 1 && !s.aborted;
}

/** Counts solutions (up to `limit`) and returns them. Used for verification. */
export function solveAll(cons: Constraints, givens: number[], limit = 2, nodeLimit = 2_000_000) {
  const s = new Solver(cons, nodeLimit, Infinity);
  if (!s.load(givens)) return { count: 0, aborted: false, sols: [] as number[][] };
  s.run(limit, null, true);
  return { count: s.count, aborted: s.aborted, sols: s.sols };
}

export function countSolutions(cons: Constraints, givens: number[], limit = 2, nodeLimit = 2_000_000) {
  const r = solveAll(cons, givens, limit, nodeLimit);
  return { count: r.count, aborted: r.aborted };
}

export function fillSolution(cons: Constraints, rng: () => number): number[] | null {
  for (let attempt = 0; attempt < 25; attempt++) {
    const s = new Solver(cons, 30000, Infinity);
    s.run(1, rng, true);
    if (s.sols.length) return s.sols[0];
  }
  return null;
}

// ---------- conflict detection for the UI ----------

/** Returns a function that flags every cell whose digit breaks a rule given the other digits. */
export function makeConflictChecker(c: Constraints): (vals: number[]) => boolean[] {
  const { conOf, domain } = buildCons(c);
  return (vals) => {
    const bad = new Array<boolean>(81).fill(false);
    const dup = (cells: number[]) => {
      const seen = new Map<number, number>();
      for (const cell of cells) {
        const v = vals[cell];
        if (!v) continue;
        const prev = seen.get(v);
        if (prev !== undefined) {
          bad[cell] = true;
          bad[prev] = true;
        } else seen.set(v, cell);
      }
    };
    for (let u = 0; u < 9; u++) {
      dup(Array.from({ length: 9 }, (_, k) => u * 9 + k));
      dup(Array.from({ length: 9 }, (_, k) => k * 9 + u));
      const br = Math.floor(u / 3) * 3;
      const bc = (u % 3) * 3;
      dup(Array.from({ length: 9 }, (_, k) => (br + Math.floor(k / 3)) * 9 + bc + (k % 3)));
    }
    const g = Int8Array.from(vals);
    for (let i = 0; i < 81; i++) {
      const v = vals[i];
      if (!v) continue;
      g[i] = 0;
      let m = domain[i];
      for (const con of conOf[i]) {
        m &= con.mask(i, g);
        if (!m) break;
      }
      g[i] = v;
      if (!(m & bit(v))) bad[i] = true;
    }
    return bad;
  };
}
