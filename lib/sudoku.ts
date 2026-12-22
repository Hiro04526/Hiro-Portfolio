// Sudoku engine: infinite, deterministic levels that mix 23 variant rules.
// Every generated puzzle is proven to have exactly one solution.
//
// How a level is made:
//   1. fill a full grid that obeys the whole-grid rules (diagonal, windoku, anti-*, non-consecutive)
//   2. read the other rules (cages, lines, dots, clues...) straight off that grid
//   3. remove givens one at a time, keeping only removals that leave a single solution

import {
  ALL_RULES,
  Arrow,
  Cage,
  Constraints,
  DENSE_RULES,
  Dot,
  LINE_RULES,
  LittleKiller,
  Pair,
  Puzzle,
  Quad,
  Rule,
  STRUCTURAL,
  Sandwich,
  XVMark,
  emptyConstraints,
  mulberry32,
  shuffle,
  KING,
  ORTH,
  rowOf,
  colOf,
} from "./sudoku-types";
import { fillSolution, isUnique } from "./sudoku-solver";

export * from "./sudoku-types";
export { countSolutions, makeConflictChecker, solveAll } from "./sudoku-solver";

const pick = <T>(arr: T[], rng: () => number): T => arr[Math.floor(rng() * arr.length)];
const orthPairs: [number, number][] = [];
for (let r = 0; r < 9; r++) {
  for (let c = 0; c < 9; c++) {
    const a = r * 9 + c;
    if (c < 8) orthPairs.push([a, a + 1]);
    if (r < 8) orthPairs.push([a, a + 9]);
  }
}

// ---------- constraint builders (all read off the finished grid) ----------

function makeCages(sol: number[], rng: () => number, coverage: number): Cage[] {
  const owner = new Array<number>(81).fill(-1);
  const cages: Cage[] = [];
  let covered = 0;
  for (const start of shuffle([...Array(81).keys()], rng)) {
    if (covered >= coverage * 81) break;
    if (owner[start] >= 0) continue;
    const cells = [start];
    const used = new Set([sol[start]]);
    const goal = 2 + Math.floor(rng() * 3);
    while (cells.length < goal) {
      const opts: number[] = [];
      for (const cell of cells) {
        for (const n of ORTH[cell]) {
          if (owner[n] < 0 && !cells.includes(n) && !used.has(sol[n]) && !opts.includes(n)) opts.push(n);
        }
      }
      if (!opts.length) break;
      const p = pick(opts, rng);
      cells.push(p);
      used.add(sol[p]);
    }
    if (cells.length < 2) continue;
    cells.sort((a, b) => a - b);
    cells.forEach((cell) => (owner[cell] = cages.length));
    cages.push({ cells, sum: cells.reduce((t, cell) => t + sol[cell], 0) });
    covered += cells.length;
  }
  return cages;
}

/** Grow a path from `start` through king-neighbours; `ok` decides whether a step is allowed. */
function walk(
  start: number,
  goal: number,
  taken: Set<number>,
  rng: () => number,
  ok: (path: number[], n: number) => boolean
): number[] {
  const path = [start];
  while (path.length < goal) {
    const cur = path[path.length - 1];
    const opts = KING[cur].filter((n) => !taken.has(n) && !path.includes(n) && ok(path, n));
    if (!opts.length) break;
    path.push(pick(opts, rng));
  }
  return path;
}

function claim(taken: Set<number>, cells: number[]) {
  cells.forEach((c) => taken.add(c));
}

function makeThermos(sol: number[], rng: () => number, taken: Set<number>, want: number): number[][] {
  const out: number[][] = [];
  for (let att = 0; att < 100 && out.length < want; att++) {
    const start = Math.floor(rng() * 81);
    if (taken.has(start)) continue;
    const path = walk(start, 3 + Math.floor(rng() * 4), taken, rng, (p, n) => sol[n] > sol[p[p.length - 1]]);
    if (path.length < 3) continue;
    claim(taken, path);
    out.push(path);
  }
  return out;
}

function makeArrows(sol: number[], rng: () => number, taken: Set<number>, want: number): Arrow[] {
  const out: Arrow[] = [];
  for (let att = 0; att < 150 && out.length < want; att++) {
    const bulb = Math.floor(rng() * 81);
    if (taken.has(bulb) || sol[bulb] < 3) continue;
    const target = sol[bulb];
    const path: number[] = [];
    const inPath = new Set<number>([bulb]);
    const dfs = (cur: number, sum: number): boolean => {
      for (const n of shuffle([...KING[cur]], rng)) {
        if (taken.has(n) || inPath.has(n)) continue;
        const s = sum + sol[n];
        if (s > target) continue;
        path.push(n);
        inPath.add(n);
        if (s === target && path.length >= 2) return true;
        if (path.length < 4 && dfs(n, s)) return true;
        path.pop();
        inPath.delete(n);
      }
      return false;
    };
    if (!dfs(bulb, 0)) continue;
    claim(taken, [bulb, ...path]);
    out.push({ bulb, path: [...path] });
  }
  return out;
}

function makePalindromes(sol: number[], rng: () => number, taken: Set<number>, want: number): number[][] {
  const out: number[][] = [];
  for (let att = 0; att < 200 && out.length < want; att++) {
    const center = Math.floor(rng() * 81);
    if (taken.has(center)) continue;
    const target = 3 + 2 * Math.floor(rng() * 3);
    const line = [center];
    const used = new Set([center]);
    while (line.length < target) {
      const l = line[0];
      const r = line[line.length - 1];
      const opts: [number, number][] = [];
      for (const nl of KING[l]) {
        for (const nr of KING[r]) {
          if (nl === nr || taken.has(nl) || taken.has(nr) || used.has(nl) || used.has(nr)) continue;
          if (sol[nl] === sol[nr]) opts.push([nl, nr]);
        }
      }
      if (!opts.length) break;
      const [nl, nr] = pick(opts, rng);
      line.unshift(nl);
      line.push(nr);
      used.add(nl);
      used.add(nr);
    }
    if (line.length < 3) continue;
    claim(taken, line);
    out.push(line);
  }
  return out;
}

function makeWhispers(sol: number[], rng: () => number, taken: Set<number>, want: number): number[][] {
  const out: number[][] = [];
  for (let att = 0; att < 200 && out.length < want; att++) {
    const start = Math.floor(rng() * 81);
    if (taken.has(start)) continue;
    const path = walk(start, 3 + Math.floor(rng() * 5), taken, rng, (p, n) => Math.abs(sol[n] - sol[p[p.length - 1]]) >= 5);
    if (path.length < 3) continue;
    claim(taken, path);
    out.push(path);
  }
  return out;
}

function makeRenbans(sol: number[], rng: () => number, taken: Set<number>, want: number): number[][] {
  const out: number[][] = [];
  for (let att = 0; att < 400 && out.length < want; att++) {
    const start = Math.floor(rng() * 81);
    if (taken.has(start)) continue;
    const goal = 3 + Math.floor(rng() * 3);
    const path = walk(start, goal, taken, rng, (p, n) => {
      const vals = p.map((c) => sol[c]);
      if (vals.includes(sol[n])) return false;
      return Math.max(...vals, sol[n]) - Math.min(...vals, sol[n]) <= goal - 1;
    });
    const vals = path.map((c) => sol[c]);
    if (path.length < 3 || Math.max(...vals) - Math.min(...vals) !== path.length - 1) continue;
    claim(taken, path);
    out.push(path);
  }
  return out;
}

function makeBetweens(sol: number[], rng: () => number, taken: Set<number>, want: number): number[][] {
  const out: number[][] = [];
  for (let att = 0; att < 300 && out.length < want; att++) {
    const a = Math.floor(rng() * 81);
    if (taken.has(a)) continue;
    const va = sol[a];
    const path = [a];
    const inner = 1 + Math.floor(rng() * 3);
    let dir = 0;
    let ok = true;
    for (let s = 0; s < inner && ok; s++) {
      const cur = path[path.length - 1];
      const opts = KING[cur].filter(
        (n) => !taken.has(n) && !path.includes(n) && sol[n] !== va && (dir === 0 || dir * (sol[n] - va) > 0)
      );
      if (!opts.length) {
        ok = false;
        break;
      }
      const n = pick(opts, rng);
      if (dir === 0) dir = sol[n] > va ? 1 : -1;
      path.push(n);
    }
    if (!ok) continue;
    const innerVals = path.slice(1).map((c) => sol[c]);
    const extreme = dir > 0 ? Math.max(...innerVals) : Math.min(...innerVals);
    const cur = path[path.length - 1];
    const ends = KING[cur].filter((n) => !taken.has(n) && !path.includes(n) && dir * (sol[n] - extreme) > 0);
    if (!ends.length) continue;
    path.push(pick(ends, rng));
    claim(taken, path);
    out.push(path);
  }
  return out;
}

function makeLockouts(sol: number[], rng: () => number, taken: Set<number>, want: number): number[][] {
  const out: number[][] = [];
  for (let att = 0; att < 1500 && out.length < want; att++) {
    const start = Math.floor(rng() * 81);
    if (taken.has(start)) continue;
    const path = walk(start, 3 + Math.floor(rng() * 4), taken, rng, () => true);
    if (path.length < 3) continue;
    const a = sol[path[0]];
    const b = sol[path[path.length - 1]];
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (hi - lo < 4) continue;
    if (!path.slice(1, -1).every((c) => sol[c] < lo || sol[c] > hi)) continue;
    claim(taken, path);
    out.push(path);
  }
  return out;
}

function makeZippers(sol: number[], rng: () => number, taken: Set<number>, want: number): number[][] {
  const out: number[][] = [];
  for (let att = 0; att < 300 && out.length < want; att++) {
    const c = Math.floor(rng() * 81);
    if (taken.has(c) || sol[c] < 3) continue;
    const S = sol[c];
    const pairs = 1 + Math.floor(rng() * 3);
    const line = [c];
    const used = new Set([c]);
    for (let s = 0; s < pairs; s++) {
      const l = line[0];
      const r = line[line.length - 1];
      const opts: [number, number][] = [];
      for (const nl of KING[l]) {
        for (const nr of KING[r]) {
          if (nl === nr || taken.has(nl) || taken.has(nr) || used.has(nl) || used.has(nr)) continue;
          if (sol[nl] + sol[nr] === S) opts.push([nl, nr]);
        }
      }
      if (!opts.length) break;
      const [nl, nr] = pick(opts, rng);
      line.unshift(nl);
      line.push(nr);
      used.add(nl);
      used.add(nr);
    }
    if (line.length < 3) continue;
    claim(taken, line);
    out.push(line);
  }
  return out;
}

/** Equal-sum lines: one path whose runs inside each 3x3 box (segments, in path order) all share one total. */
function makeEqualSums(sol: number[], rng: () => number, blocked: Set<number>): number[][][] {
  const out: number[][][] = [];
  const used = new Set(blocked);
  const want = 1 + (rng() < 0.4 ? 1 : 0);
  const box = (c: number) => Math.floor(rowOf(c) / 3) * 3 + Math.floor(colOf(c) / 3);
  for (let att = 0; att < 800 && out.length < want; att++) {
    const start = Math.floor(rng() * 81);
    if (used.has(start)) continue;
    const goalSegs = 2 + (rng() < 0.35 ? 1 : 0);
    const seg1 = [start];
    const len1 = 2 + Math.floor(rng() * 2);
    let ok = true;
    while (seg1.length < len1) {
      const last = seg1[seg1.length - 1];
      const opts = KING[last].filter((n) => !used.has(n) && !seg1.includes(n) && box(n) === box(start));
      if (!opts.length) {
        ok = false;
        break;
      }
      seg1.push(pick(opts, rng));
    }
    if (!ok) continue;
    const S = seg1.reduce((t, c) => t + sol[c], 0);
    const segs: number[][] = [seg1];
    const inLine = new Set<number>(seg1);

    const nextSeg = (): boolean => {
      if (segs.length >= goalSegs) return true;
      const lastSeg = segs[segs.length - 1];
      const last = lastSeg[lastSeg.length - 1];
      const firsts = KING[last].filter((n) => !used.has(n) && !inLine.has(n) && box(n) !== box(last));
      for (const first of shuffle(firsts, rng)) {
        const seg = [first];
        const grow = (sum: number): boolean => {
          if (sum === S) {
            segs.push([...seg]);
            seg.forEach((c) => inLine.add(c));
            if (nextSeg()) return true;
            segs.pop();
            seg.forEach((c) => inLine.delete(c));
            return false;
          }
          if (sum > S || seg.length >= 4) return false;
          const l = seg[seg.length - 1];
          const opts = KING[l].filter((n) => !used.has(n) && !inLine.has(n) && !seg.includes(n) && box(n) === box(first));
          for (const n of shuffle(opts, rng)) {
            seg.push(n);
            if (grow(sum + sol[n])) return true;
            seg.pop();
          }
          return false;
        };
        if (grow(sol[first])) return true;
      }
      return false;
    };

    if (!nextSeg()) continue;
    out.push(segs);
    segs.flat().forEach((c) => used.add(c));
  }
  return out;
}

function makeQuads(sol: number[], rng: () => number, want: number): Quad[] {
  const out: Quad[] = [];
  for (let att = 0; att < 200 && out.length < want; att++) {
    const r = Math.floor(rng() * 8);
    const c = Math.floor(rng() * 8);
    if (out.some((q) => Math.abs(q.r - r) <= 1 && Math.abs(q.c - c) <= 1)) continue;
    const tl = r * 9 + c;
    const vals = [...new Set([sol[tl], sol[tl + 1], sol[tl + 9], sol[tl + 10]])];
    const k = Math.min(vals.length, 2 + Math.floor(rng() * 3));
    out.push({ r, c, digits: shuffle([...vals], rng).slice(0, k).sort((x, y) => x - y) });
  }
  return out;
}

function makeSandwiches(sol: number[], rng: () => number, want: number): Sandwich[] {
  const lines: { kind: "row" | "col"; index: number }[] = [];
  for (let k = 0; k < 9; k++) {
    lines.push({ kind: "row", index: k });
    lines.push({ kind: "col", index: k });
  }
  return shuffle(lines, rng)
    .slice(0, want)
    .map(({ kind, index }) => {
      const cells = Array.from({ length: 9 }, (_, k) => (kind === "row" ? index * 9 + k : k * 9 + index));
      const p1 = cells.findIndex((c) => sol[c] === 1);
      const p9 = cells.findIndex((c) => sol[c] === 9);
      let sum = 0;
      for (let j = Math.min(p1, p9) + 1; j < Math.max(p1, p9); j++) sum += sol[cells[j]];
      return { kind, index, sum };
    });
}

function makeLittleKillers(sol: number[], rng: () => number, want: number): LittleKiller[] {
  const out: LittleKiller[] = [];
  const seen = new Set<string>();
  for (let att = 0; att < 200 && out.length < want; att++) {
    const side = rng() < 0.5 ? "right" : "bottom";
    const index = Math.floor(rng() * 9);
    const dir: -1 | 1 = rng() < 0.5 ? -1 : 1;
    const key = `${side}${index}`; // one clue per edge slot
    if (seen.has(key)) continue;
    const cells: number[] = [];
    let r = side === "right" ? index : 8;
    let c = side === "right" ? 8 : index;
    while (r >= 0 && r <= 8 && c >= 0 && c <= 8) {
      cells.push(r * 9 + c);
      if (side === "right") {
        c -= 1;
        r += dir;
      } else {
        r -= 1;
        c += dir;
      }
    }
    if (cells.length < 3) continue;
    seen.add(key);
    out.push({ cells, sum: cells.reduce((t, cell) => t + sol[cell], 0), side, index, dir });
  }
  return out;
}

// ---------- level plan ----------

/** One new variant every level from 4 to 26, in this order. */
const INTRO_ORDER: Rule[] = [
  "diagonal",
  "thermo",
  "killer",
  "antiknight",
  "evenodd",
  "kropki",
  "arrow",
  "windoku",
  "whisper",
  "sandwich",
  "palindrome",
  "renban",
  "antiking",
  "greaterthan",
  "xv",
  "consecutive",
  "nonconsecutive",
  "quadruple",
  "littlekiller",
  "between",
  "lockout",
  "zipper",
  "equalsum",
];

function compatible(chosen: Rule[], next: Rule): boolean {
  const all = [...chosen, next];
  const count = (g: Rule[]) => all.filter((r) => g.includes(r)).length;
  if (count(STRUCTURAL) > 2) return false;
  if (count(LINE_RULES) > 2) return false;
  if (count(DENSE_RULES) > 1) return false;
  if (all.includes("nonconsecutive") && (all.includes("consecutive") || all.includes("kropki"))) return false;
  return true;
}

export function planFor(level: number): { rules: Rule[]; target: number; newRule: Rule | null } {
  const lvl = Math.max(1, Math.floor(level));
  if (lvl <= 3) return { rules: [], target: [42, 38, 34][lvl - 1], newRule: null };
  if (lvl <= 3 + INTRO_ORDER.length) {
    const rule = INTRO_ORDER[lvl - 4];
    return { rules: [rule], target: 32, newRule: rule };
  }

  const rng = mulberry32(lvl * 104729 + 17);
  let k = lvl < 40 ? 2 : 3;
  if (lvl >= 70 && rng() < 0.3) k++;
  if (lvl >= 45 && rng() < 0.2) k--;
  k = Math.max(2, Math.min(4, k));
  const chosen: Rule[] = [];
  for (const r of shuffle([...ALL_RULES], rng)) {
    if (chosen.length >= k) break;
    if (compatible(chosen, r)) chosen.push(r);
  }
  const target = Math.max(22, Math.min(30, 34 - 2 * k - Math.floor(lvl / 12)));
  return { rules: ALL_RULES.filter((r) => chosen.includes(r)), target, newRule: null };
}

// ---------- generator ----------

export function generatePuzzle(level: number, budgetMs = 500): Puzzle {
  const lvl = Math.max(1, Math.floor(level));
  const plan = planFor(lvl);
  const rng = mulberry32(lvl * 7919 + 12345);
  let rules = [...plan.rules];

  // 1. a full grid under the whole-grid rules (drop the hardest one if it can't be filled)
  let solution: number[] | null = null;
  while (!solution) {
    solution = fillSolution(emptyConstraints(rules.filter((r) => STRUCTURAL.includes(r))), rng);
    if (!solution) {
      const drop = (["antiknight", "antiking", "nonconsecutive", "windoku", "diagonal"] as Rule[]).find((r) => rules.includes(r));
      if (!drop) throw new Error("could not generate a grid");
      rules = rules.filter((r) => r !== drop);
    }
  }
  const sol = solution;
  const has = (r: Rule) => rules.includes(r);
  const n = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

  // 2. read every other rule off the grid
  const cons = emptyConstraints(rules);
  const taken = new Set<number>(); // cells already on a line

  if (has("thermo")) cons.thermos = makeThermos(sol, rng, taken, n(3, 5));
  if (has("arrow")) cons.arrows = makeArrows(sol, rng, taken, n(2, 4));
  if (has("whisper")) cons.whispers = makeWhispers(sol, rng, taken, n(2, 3));
  if (has("palindrome")) cons.palindromes = makePalindromes(sol, rng, taken, n(2, 3));
  if (has("renban")) cons.renbans = makeRenbans(sol, rng, taken, n(2, 3));
  if (has("between")) cons.betweens = makeBetweens(sol, rng, taken, n(2, 4));
  if (has("lockout")) cons.lockouts = makeLockouts(sol, rng, taken, n(1, 3));
  if (has("zipper")) cons.zippers = makeZippers(sol, rng, taken, n(1, 2));
  if (has("killer")) cons.cages = makeCages(sol, rng, 0.5 + rng() * 0.2);
  if (has("equalsum")) {
    const blocked = new Set<number>([...taken, ...cons.cages.flatMap((c) => c.cells)]);
    cons.equalSums = makeEqualSums(sol, rng, blocked);
  }
  if (has("quadruple")) cons.quads = makeQuads(sol, rng, n(5, 8));
  if (has("sandwich")) cons.sandwiches = makeSandwiches(sol, rng, n(3, 5));
  if (has("littlekiller")) cons.littleKillers = makeLittleKillers(sol, rng, n(4, 6));
  if (has("evenodd")) {
    const cells = shuffle([...Array(81).keys()], rng).slice(0, n(18, 26));
    for (const c of cells) cons.parity[c] = sol[c] % 2 === 1 ? 1 : 2;
  }
  if (has("kropki")) {
    cons.kropki = [];
    for (const [a, b] of orthPairs) {
      const x = sol[a];
      const y = sol[b];
      if (Math.abs(x - y) === 1) cons.kropki.push({ a, b, black: false } as Dot);
      else if (x === 2 * y || y === 2 * x) cons.kropki.push({ a, b, black: true } as Dot);
    }
  }
  if (has("consecutive")) {
    cons.consecutive = orthPairs.filter(([a, b]) => Math.abs(sol[a] - sol[b]) === 1).map(([a, b]): Pair => ({ a, b }));
  }
  if (has("xv")) {
    cons.xv = [];
    for (const [a, b] of orthPairs) {
      const s = sol[a] + sol[b];
      if (s === 10 || s === 5) cons.xv.push({ a, b, x: s === 10 } as XVMark);
    }
  }
  if (has("greaterthan")) {
    cons.greater = shuffle([...orthPairs], rng)
      .slice(0, n(12, 16))
      .map(([a, b]): Pair => (sol[a] > sol[b] ? { a, b } : { a: b, b: a }));
  }

  // a rule whose builder found nothing to draw is dropped, so every rule shown is really in play
  const empty: Partial<Record<Rule, boolean>> = {
    thermo: !cons.thermos.length,
    arrow: !cons.arrows.length,
    whisper: !cons.whispers.length,
    palindrome: !cons.palindromes.length,
    renban: !cons.renbans.length,
    between: !cons.betweens.length,
    lockout: !cons.lockouts.length,
    zipper: !cons.zippers.length,
    killer: !cons.cages.length,
    equalsum: !cons.equalSums.length,
    quadruple: !cons.quads.length,
    sandwich: !cons.sandwiches.length,
    littlekiller: !cons.littleKillers.length,
    evenodd: !cons.parity.some(Boolean),
    greaterthan: !cons.greater.length,
  };
  cons.rules = rules.filter((r) => !empty[r]);

  // 3. remove givens one at a time, keeping the solution unique
  const givens = [...sol];
  const deadline = performance.now() + budgetMs;
  let clues = 81;
  for (const i of shuffle([...Array(81).keys()], rng)) {
    if (clues <= plan.target || performance.now() > deadline) break;
    const keep = givens[i];
    givens[i] = 0;
    if (isUnique(cons, givens, deadline)) clues--;
    else givens[i] = keep;
  }

  return {
    ...cons,
    level: lvl,
    givens,
    solution: sol,
    newRule: plan.newRule && cons.rules.includes(plan.newRule) ? plan.newRule : null,
  };
}

export type { Constraints, Puzzle };
export { rowOf, colOf };
