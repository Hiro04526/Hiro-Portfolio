"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Eraser, Lightbulb, Pencil, SearchCheck, Undo2, X } from "lucide-react";
import { confetti } from "@/lib/confetti";
import { type Puzzle, RULE_INFO, generatePuzzle, makeConflictChecker } from "@/lib/sudoku";
import { OUTSIDE_PAD, OutsideClues, OverLayer, UnderLayer, needsPad } from "@/components/sudoku-layers";
import { cn } from "@/lib/utils";

const LEVEL_KEY = "sudoku-level";
const cache = new Map<number, Puzzle>();

function getPuzzle(level: number): Puzzle {
  let p = cache.get(level);
  if (!p) {
    p = generatePuzzle(level);
    cache.set(level, p);
  }
  return p;
}

type Snap = { vals: number[]; notes: number[] };

const rowOf = (i: number) => Math.floor(i / 9);
const colOf = (i: number) => i % 9;
const boxOf = (i: number) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function SudokuGame({ onClose }: { onClose: () => void }) {
  const [level, setLevel] = useState(1);
  const [loaded, setLoaded] = useState(false);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [vals, setVals] = useState<number[]>([]);
  const [notes, setNotes] = useState<number[]>([]);
  const [history, setHistory] = useState<Snap[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [won, setWon] = useState(false);
  const [hints, setHints] = useState(0);
  const [wrong, setWrong] = useState<number[]>([]);
  const [msg, setMsg] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);

  // Open: lock page scroll, restore saved level.
  useEffect(() => {
    try {
      const saved = parseInt(localStorage.getItem(LEVEL_KEY) ?? "1", 10);
      if (saved > 0) setLevel(saved);
    } catch {
      /* storage unavailable */
    }
    setLoaded(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Build the puzzle for the current level (deferred one tick so the "generating" state can paint).
  useEffect(() => {
    if (!loaded) return;
    setPuzzle(null);
    try {
      localStorage.setItem(LEVEL_KEY, String(level));
    } catch {
      /* ignore */
    }
    const id = setTimeout(() => {
      const p = getPuzzle(level);
      setVals([...p.givens]);
      setNotes(new Array(81).fill(0));
      setHistory([]);
      setSel(null);
      setNoteMode(false);
      setSeconds(0);
      setWon(false);
      setHints(0);
      setWrong([]);
      setMsg("");
      setPuzzle(p);
    }, 30);
    return () => clearTimeout(id);
  }, [level, loaded]);

  // Timer
  useEffect(() => {
    if (!puzzle || won) return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [puzzle, won]);

  const checker = useMemo(() => (puzzle ? makeConflictChecker(puzzle) : null), [puzzle]);
  const conflicts = useMemo(() => (checker ? checker(vals) : []), [checker, vals]);

  // windoku windows and equal-sum regions, looked up per cell
  const windoku = useMemo(() => {
    const m = new Array<boolean>(81).fill(false);
    if (puzzle?.rules.includes("windoku")) {
      for (const r0 of [1, 5]) for (const c0 of [1, 5]) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) m[(r0 + a) * 9 + c0 + b] = true;
    }
    return m;
  }, [puzzle]);

  const eqRegion = useMemo(() => {
    // per cell: region id (unique per region) and which set it belongs to
    const region = new Array<number>(81).fill(-1);
    const setIdx = new Array<number>(81).fill(-1);
    const first = new Set<number>();
    let id = 0;
    puzzle?.equalSums.forEach((set, si) =>
      set.forEach((cells) => {
        cells.forEach((c) => {
          region[c] = id;
          setIdx[c] = si;
        });
        first.add(Math.min(...cells));
        id++;
      })
    );
    return { region, setIdx, first };
  }, [puzzle]);

  const cageOf = useMemo(() => {
    const m = new Array<number>(81).fill(-1);
    puzzle?.cages.forEach((cg, ci) => cg.cells.forEach((c) => (m[c] = ci)));
    return m;
  }, [puzzle]);

  const counts = useMemo(() => {
    const n = new Array<number>(10).fill(0);
    for (const v of vals) if (v) n[v]++;
    return n;
  }, [vals]);

  const isGiven = (i: number) => !!puzzle && puzzle.givens[i] > 0;

  const checkWin = (next: number[]) => {
    if (!puzzle) return;
    if (next.every((v, i) => v === puzzle.solution[i])) {
      setWon(true);
      confetti();
    }
  };

  const pushHistory = () => setHistory((h) => [...h.slice(-199), { vals: [...vals], notes: [...notes] }]);

  const setDigit = useCallback(
    (d: number) => {
      if (!puzzle || sel === null || won || isGiven(sel)) return;
      setWrong([]);
      setMsg("");
      if (noteMode) {
        if (vals[sel]) return;
        pushHistory();
        setNotes((n) => {
          const next = [...n];
          next[sel] ^= 1 << (d - 1);
          return next;
        });
        return;
      }
      pushHistory();
      const nextVals = [...vals];
      nextVals[sel] = nextVals[sel] === d ? 0 : d;
      setVals(nextVals);
      setNotes((n) => {
        const next = [...n];
        next[sel] = 0;
        if (nextVals[sel]) {
          const bit = 1 << (d - 1);
          for (let i = 0; i < 81; i++) {
            if (i !== sel && (rowOf(i) === rowOf(sel) || colOf(i) === colOf(sel) || boxOf(i) === boxOf(sel))) {
              next[i] &= ~bit;
            }
          }
        }
        return next;
      });
      checkWin(nextVals);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [puzzle, sel, won, noteMode, vals, notes]
  );

  const erase = useCallback(() => {
    if (!puzzle || sel === null || won || isGiven(sel)) return;
    if (!vals[sel] && !notes[sel]) return;
    setWrong([]);
    setMsg("");
    pushHistory();
    setVals((v) => {
      const n = [...v];
      n[sel] = 0;
      return n;
    });
    setNotes((n) => {
      const next = [...n];
      next[sel] = 0;
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzle, sel, won, vals, notes]);

  const undo = useCallback(() => {
    setHistory((h) => {
      if (!h.length || won) return h;
      const last = h[h.length - 1];
      setVals(last.vals);
      setNotes(last.notes);
      setWrong([]);
      return h.slice(0, -1);
    });
  }, [won]);

  const hint = () => {
    if (!puzzle || won) return;
    let target = sel !== null && !isGiven(sel) && vals[sel] !== puzzle.solution[sel] ? sel : -1;
    if (target < 0) target = vals.findIndex((v, i) => v !== puzzle.solution[i]);
    if (target < 0) return;
    pushHistory();
    const nextVals = [...vals];
    nextVals[target] = puzzle.solution[target];
    setVals(nextVals);
    setNotes((n) => {
      const next = [...n];
      next[target] = 0;
      return next;
    });
    setSel(target);
    setHints((h) => h + 1);
    setWrong([]);
    setMsg("");
    checkWin(nextVals);
  };

  const check = () => {
    if (!puzzle || won) return;
    const bad = vals.map((v, i) => (v && v !== puzzle.solution[i] ? i : -1)).filter((i) => i >= 0);
    setWrong(bad);
    setMsg(bad.length ? `${bad.length} wrong ${bad.length === 1 ? "digit" : "digits"} (marked red).` : "Looking good so far, no mistakes.");
  };

  // Keyboard support (desktop)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (!puzzle) return;
      if (e.key >= "1" && e.key <= "9") return setDigit(Number(e.key));
      if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") return erase();
      if (e.key === "n" || e.key === "N") return setNoteMode((m) => !m);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        return undo();
      }
      const move: Record<string, number> = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
      if (e.key in move) {
        e.preventDefault();
        setSel((s) => {
          if (s === null) return 40;
          const r = rowOf(s) + (e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0);
          const c = colOf(s) + (e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0);
          return r < 0 || r > 8 || c < 0 || c > 8 ? s : r * 9 + c;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [puzzle, setDigit, erase, undo, onClose]);

  const goLevel = (n: number) => setLevel(Math.max(1, n));

  const activeRules = puzzle ? (puzzle.rules.length ? puzzle.rules : []) : [];
  const selVal = sel !== null ? vals[sel] : 0;

  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-ink/60 p-2 backdrop-blur-sm sm:p-3"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Sudoku Mix game"
        tabIndex={-1}
        className="my-auto w-full max-w-[460px] select-none rounded-2xl border border-line bg-bg p-3 shadow-2xl shadow-accent/30 outline-none sm:p-4"
      >
        {/* Header */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => goLevel(level - 1)}
              disabled={level <= 1}
              aria-label="Previous level"
              className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink disabled:opacity-30"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="min-w-[6.5rem] text-center">
              <h2 className="font-display text-xl font-semibold leading-tight tracking-tight">Level {level}</h2>
              <p className="font-mono text-[11px] text-muted">
                ⏱ {fmtTime(seconds)}
                {hints > 0 ? ` · ${hints} hint${hints > 1 ? "s" : ""}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => goLevel(level + 1)}
              aria-label="Next level"
              className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game"
            className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Rules for this level */}
        <div className="mb-2 min-h-[2.75rem] rounded-xl border border-line bg-surface px-3 py-2">
          {puzzle ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="chip !py-0.5 !text-[11px]">Classic</span>
                {activeRules.map((r) => (
                  <span key={r} className="chip !border-accent/40 !bg-accent/10 !py-0.5 !text-[11px] !text-accent">
                    {RULE_INFO[r].label}
                    {puzzle.newRule === r && <b className="ml-1 rounded bg-accent px-1 text-[9px] uppercase text-accent-ink">new</b>}
                  </span>
                ))}
              </div>
              <ul className="mt-1.5 space-y-0.5 text-[11px] leading-snug text-muted">
                {(activeRules.length ? activeRules : (["classic"] as const)).map((r) => (
                  <li key={r}>
                    <span className="font-medium text-ink/80">{RULE_INFO[r].label}:</span> {RULE_INFO[r].text}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="py-1 text-sm text-muted">Generating level {level}…</p>
          )}
        </div>

        {/* Board */}
        <div className="relative aspect-square w-full">
          {puzzle && needsPad(puzzle) && <OutsideClues puzzle={puzzle} />}
          <div
            className="absolute overflow-hidden rounded-lg border-2 border-ink/60 bg-bg"
            style={{ inset: puzzle && needsPad(puzzle) ? OUTSIDE_PAD : 0 }}
          >
          {puzzle ? (
            <>
              <UnderLayer puzzle={puzzle} />
              <div className="relative grid h-full w-full grid-cols-9 grid-rows-9">
                {vals.map((v, i) => {
                  const r = rowOf(i);
                  const c = colOf(i);
                  const given = isGiven(i);
                  const selected = i === sel;
                  const peer =
                    sel !== null && !selected && (rowOf(sel) === r || colOf(sel) === c || boxOf(sel) === boxOf(i));
                  const same = sel !== null && selVal > 0 && v === selVal && !selected;
                  const onDiag =
                    puzzle.rules.includes("diagonal") && (r === c || r + c === 8);
                  const ci = cageOf[i];
                  const cage = ci >= 0 ? puzzle.cages[ci] : null;
                  const isLabel = cage && Math.min(...cage.cells) === i;
                  const same_ = (j: number | null) => j !== null && cageOf[j] === ci;
                  const up = r > 0 ? i - 9 : null;
                  const down = r < 8 ? i + 9 : null;
                  const left = c > 0 ? i - 1 : null;
                  const right = c < 8 ? i + 1 : null;

                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setSel(i)}
                      aria-label={`Row ${r + 1}, column ${c + 1}, ${v ? `digit ${v}${given ? ", given" : ""}` : "empty"}`}
                      aria-pressed={selected}
                      className={cn(
                        "relative grid min-h-0 min-w-0 touch-manipulation place-items-center border-0 border-b border-r border-line p-0 font-sans leading-none outline-none",
                        c % 3 === 2 && c < 8 && "border-r-2 border-r-ink/50",
                        r % 3 === 2 && r < 8 && "border-b-2 border-b-ink/50",
                        c === 8 && "border-r-0",
                        r === 8 && "border-b-0",
                        selected
                          ? "bg-accent/35"
                          : wrong.includes(i)
                            ? "bg-red-500/30"
                            : same
                              ? "bg-accent/20"
                              : peer
                                ? "bg-ink/[0.07]"
                                : onDiag
                                  ? "bg-accent/[0.09]"
                                  : windoku[i]
                                    ? "bg-accent/[0.08]"
                                    : ""
                      )}
                    >
                      {cage && (
                        <span
                          aria-hidden
                          className={cn(
                            "pointer-events-none absolute inset-[2px] border-0 border-dashed border-ink/55",
                            !same_(up) && "border-t",
                            !same_(down) && "border-b",
                            !same_(left) && "border-l",
                            !same_(right) && "border-r"
                          )}
                        />
                      )}
                      {isLabel && (
                        <span
                          aria-hidden
                          className="pointer-events-none absolute left-[4px] top-[2px] font-mono text-[8px] font-semibold leading-none text-ink/70 sm:text-[9px]"
                        >
                          {cage.sum}
                        </span>
                      )}
                      {eqRegion.region[i] >= 0 && (
                        <span
                          aria-hidden
                          className={cn(
                            "pointer-events-none absolute inset-[4px] border-0 border-dotted",
                            eqRegion.setIdx[i] === 0 ? "border-sky-500/80" : "border-amber-500/80",
                            (r === 0 || eqRegion.region[i - 9] !== eqRegion.region[i]) && "border-t-2",
                            (r === 8 || eqRegion.region[i + 9] !== eqRegion.region[i]) && "border-b-2",
                            (c === 0 || eqRegion.region[i - 1] !== eqRegion.region[i]) && "border-l-2",
                            (c === 8 || eqRegion.region[i + 1] !== eqRegion.region[i]) && "border-r-2"
                          )}
                        />
                      )}
                      {eqRegion.first.has(i) && eqRegion.region[i] >= 0 && (
                        <span
                          aria-hidden
                          className={cn(
                            "pointer-events-none absolute right-[4px] top-[2px] font-mono text-[9px] font-bold leading-none",
                            eqRegion.setIdx[i] === 0 ? "text-sky-500" : "text-amber-500"
                          )}
                        >
                          =
                        </span>
                      )}
                      {v ? (
                        <span
                          className={cn(
                            "relative text-[1.35rem] sm:text-2xl",
                            conflicts[i] ? "font-bold text-red-500" : given ? "font-semibold text-ink" : "font-medium text-accent"
                          )}
                        >
                          {v}
                        </span>
                      ) : notes[i] ? (
                        <span aria-hidden className="pointer-events-none absolute inset-[3px] grid grid-cols-3 grid-rows-3 place-items-center">
                          {Array.from({ length: 9 }, (_, k) => (
                            <span key={k} className="font-mono text-[9px] leading-none text-muted sm:text-[11px]">
                              {notes[i] & (1 << k) ? k + 1 : ""}
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              <OverLayer puzzle={puzzle} />
            </>
          ) : (
            <div className="grid h-full place-items-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent" role="status" aria-label="Generating puzzle" />
            </div>
          )}
          </div>
        </div>

        {/* Controls */}
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          <ToolButton label="Undo" onClick={undo} disabled={!history.length || won}>
            <Undo2 className="h-5 w-5" />
          </ToolButton>
          <ToolButton label="Erase" onClick={erase} disabled={won}>
            <Eraser className="h-5 w-5" />
          </ToolButton>
          <ToolButton label="Notes" onClick={() => setNoteMode((m) => !m)} active={noteMode}>
            <Pencil className="h-5 w-5" />
          </ToolButton>
          <ToolButton label="Hint" onClick={hint} disabled={won || !puzzle}>
            <Lightbulb className="h-5 w-5" />
          </ToolButton>
          <ToolButton label="Check" onClick={check} disabled={won || !puzzle}>
            <SearchCheck className="h-5 w-5" />
          </ToolButton>
        </div>

        {/* Number pad */}
        <div className="mt-2 grid grid-cols-9 gap-1">
          {Array.from({ length: 9 }, (_, k) => k + 1).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDigit(d)}
              disabled={!puzzle || won || counts[d] >= 9}
              aria-label={`Enter ${d}`}
              className={cn(
                "grid touch-manipulation place-items-center rounded-lg border border-line bg-surface py-1.5 transition-colors active:scale-95 active:bg-accent/30 disabled:opacity-30",
                noteMode ? "text-muted" : "text-accent"
              )}
            >
              <span className="text-xl font-semibold leading-none sm:text-2xl">{d}</span>
              <span className="mt-0.5 font-mono text-[9px] leading-none text-muted">{9 - counts[d] > 0 ? 9 - counts[d] : "✓"}</span>
            </button>
          ))}
        </div>

        <div aria-live="polite" className="min-h-[2.5rem]">
          {won ? (
            <div className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2.5">
              <p className="text-sm font-medium">
                Solved in {fmtTime(seconds)}
                {hints ? ` with ${hints} hint${hints > 1 ? "s" : ""}` : ""}! 🎉
              </p>
              <button type="button" onClick={() => goLevel(level + 1)} className="btn-primary !px-3.5 !py-1.5 shrink-0">
                Level {level + 1} <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <p className="mt-2 text-center text-xs text-muted">{msg || (noteMode ? "Notes mode: tap numbers to pencil in candidates." : "Tap a cell, then a number.")}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ToolButton({
  label,
  onClick,
  children,
  disabled,
  active,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        "flex touch-manipulation flex-col items-center gap-0.5 rounded-xl border py-1.5 text-[11px] font-medium transition-colors active:scale-95 disabled:opacity-30",
        active ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-muted hover:text-ink"
      )}
    >
      {children}
      {label}
    </button>
  );
}
