"use client";

import type { Puzzle } from "@/lib/sudoku";

// Drawing for the Sudoku variants. Everything is positioned in a 9x9 viewBox so it scales with the board.
// UnderLayer sits below the digits (lines, shapes); OverLayer sits above them (dots, bars, signs).

const col = (i: number) => i % 9;
const row = (i: number) => Math.floor(i / 9);
const X = (i: number) => col(i) + 0.5;
const Y = (i: number) => row(i) + 0.5;
const bgFill = { fill: "hsl(var(--bg))" } as const;

export const OUTSIDE_PAD = 20;

export function needsPad(p: Puzzle): boolean {
  return p.sandwiches.length > 0 || p.littleKillers.length > 0;
}

function Line({ cells, className, w, op, dash }: { cells: number[]; className: string; w: number; op: number; dash?: string }) {
  return (
    <polyline
      points={cells.map((c) => `${X(c)},${Y(c)}`).join(" ")}
      fill="none"
      stroke="currentColor"
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={dash}
      className={className}
      opacity={op}
    />
  );
}

function ArrowShape({ bulb, path }: { bulb: number; path: number[] }) {
  const pts = [bulb, ...path];
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  let dx = X(b) - X(a);
  let dy = Y(b) - Y(a);
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const px = -dy;
  const py = dx;
  const bx = X(b);
  const by = Y(b);
  const head = `${bx - dx * 0.24 + px * 0.17},${by - dy * 0.24 + py * 0.17} ${bx},${by} ${bx - dx * 0.24 - px * 0.17},${by - dy * 0.24 - py * 0.17}`;
  return (
    <g className="text-ink" opacity="0.5">
      <Line cells={pts} className="" w={0.08} op={1} />
      <polyline points={head} fill="none" stroke="currentColor" strokeWidth="0.08" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={X(bulb)} cy={Y(bulb)} r="0.37" stroke="currentColor" strokeWidth="0.08" style={bgFill} />
    </g>
  );
}

export function UnderLayer({ puzzle: p }: { puzzle: Puzzle }) {
  const any =
    p.thermos.length ||
    p.arrows.length ||
    p.palindromes.length ||
    p.whispers.length ||
    p.renbans.length ||
    p.betweens.length ||
    p.lockouts.length ||
    p.zippers.length ||
    p.equalSums.length ||
    p.parity.some(Boolean);
  if (!any) return null;
  return (
    <svg viewBox="0 0 9 9" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      {p.parity.map((v, i) =>
        v === 1 ? (
          <circle key={`o${i}`} cx={X(i)} cy={Y(i)} r="0.38" fill="currentColor" className="text-ink" opacity="0.13" />
        ) : v === 2 ? (
          <rect key={`e${i}`} x={X(i) - 0.36} y={Y(i) - 0.36} width="0.72" height="0.72" rx="0.06" fill="currentColor" className="text-ink" opacity="0.13" />
        ) : null
      )}
      {p.thermos.map((t, ti) => (
        <g key={`t${ti}`} className="text-accent">
          <Line cells={t} className="" w={0.26} op={0.38} />
          <circle cx={X(t[0])} cy={Y(t[0])} r="0.4" fill="currentColor" opacity="0.38" />
        </g>
      ))}
      {p.palindromes.map((l, k) => (
        <Line key={`p${k}`} cells={l} className="text-slate-500" w={0.24} op={0.38} />
      ))}
      {p.whispers.map((l, k) => (
        <Line key={`w${k}`} cells={l} className="text-emerald-500" w={0.2} op={0.55} />
      ))}
      {p.renbans.map((l, k) => (
        <Line key={`r${k}`} cells={l} className="text-fuchsia-500" w={0.22} op={0.4} />
      ))}
      {p.zippers.map((l, k) => (
        <g key={`z${k}`} className="text-purple-400">
          <Line cells={l} className="" w={0.2} op={0.8} dash="0.32 0.22" />
          <circle cx={X(l[(l.length - 1) / 2])} cy={Y(l[(l.length - 1) / 2])} r="0.3" stroke="currentColor" strokeWidth="0.07" style={bgFill} />
        </g>
      ))}
      {p.equalSums.map((segs, k) => (
        <Line key={`e${k}`} cells={segs.flat()} className="text-blue-500" w={0.2} op={0.8} dash="0.32 0.22" />
      ))}
      {p.betweens.map((l, k) => {
        const a = l[0];
        const b = l[l.length - 1];
        return (
          <g key={`b${k}`} className="text-sky-500">
            <Line cells={l} className="" w={0.08} op={0.85} />
            {[a, b].map((c) => (
              <circle key={c} cx={X(c)} cy={Y(c)} r="0.34" stroke="currentColor" strokeWidth="0.08" style={bgFill} />
            ))}
          </g>
        );
      })}
      {p.lockouts.map((l, k) => {
        const a = l[0];
        const b = l[l.length - 1];
        return (
          <g key={`l${k}`} className="text-rose-500">
            <Line cells={l} className="" w={0.08} op={0.85} />
            {[a, b].map((c) => (
              <rect
                key={c}
                x={X(c) - 0.25}
                y={Y(c) - 0.25}
                width="0.5"
                height="0.5"
                transform={`rotate(45 ${X(c)} ${Y(c)})`}
                stroke="currentColor"
                strokeWidth="0.08"
                style={bgFill}
              />
            ))}
          </g>
        );
      })}
      {p.arrows.map((a, k) => (
        <ArrowShape key={`a${k}`} bulb={a.bulb} path={a.path} />
      ))}
    </svg>
  );
}

export function OverLayer({ puzzle: p }: { puzzle: Puzzle }) {
  const any = p.kropki.length || p.consecutive.length || p.xv.length || p.greater.length || p.quads.length;
  if (!any) return null;
  const mid = (a: number, b: number) => ({ x: (X(a) + X(b)) / 2, y: (Y(a) + Y(b)) / 2, horiz: row(a) === row(b) });
  return (
    <svg viewBox="0 0 9 9" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
      {p.kropki.map((d, k) => {
        const m = mid(d.a, d.b);
        return d.black ? (
          <circle key={`k${k}`} cx={m.x} cy={m.y} r="0.13" fill="currentColor" className="text-ink" />
        ) : (
          <circle key={`k${k}`} cx={m.x} cy={m.y} r="0.13" stroke="currentColor" strokeWidth="0.045" className="text-ink" style={bgFill} />
        );
      })}
      {p.consecutive.map((d, k) => {
        const m = mid(d.a, d.b);
        const w = m.horiz ? 0.14 : 0.36;
        const h = m.horiz ? 0.36 : 0.14;
        return <rect key={`c${k}`} x={m.x - w / 2} y={m.y - h / 2} width={w} height={h} rx="0.05" fill="currentColor" className="text-accent" opacity="0.9" />;
      })}
      {p.xv.map((d, k) => {
        const m = mid(d.a, d.b);
        return (
          <text
            key={`x${k}`}
            x={m.x}
            y={m.y}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="0.36"
            fontWeight="700"
            className="font-mono"
            fill="currentColor"
            stroke="hsl(var(--bg))"
            strokeWidth="0.1"
            paintOrder="stroke"
          >
            {d.x ? "X" : "V"}
          </text>
        );
      })}
      {p.greater.map((d, k) => {
        // sign sits between the cells, its open side faces the larger digit (cell a)
        const m = mid(d.a, d.b);
        let dx = X(d.b) - X(d.a);
        let dy = Y(d.b) - Y(d.a);
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
        const px = -dy;
        const py = dx;
        const pts = `${m.x - dx * 0.09 + px * 0.14},${m.y - dy * 0.09 + py * 0.14} ${m.x + dx * 0.09},${m.y + dy * 0.09} ${m.x - dx * 0.09 - px * 0.14},${m.y - dy * 0.09 - py * 0.14}`;
        return (
          <polyline key={`g${k}`} points={pts} fill="none" stroke="currentColor" strokeWidth="0.07" strokeLinecap="round" strokeLinejoin="round" className="text-ink" opacity="0.75" />
        );
      })}
      {p.quads.map((q, k) => {
        const cx = q.c + 1;
        const cy = q.r + 1;
        const text = q.digits.join("");
        return (
          <g key={`q${k}`} className="text-ink">
            <circle cx={cx} cy={cy} r="0.34" stroke="currentColor" strokeWidth="0.045" style={bgFill} opacity="0.95" />
            <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={text.length > 3 ? 0.2 : text.length > 2 ? 0.23 : 0.28} fontWeight="600" className="font-mono" fill="currentColor">
              {text}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Clues that live outside the grid: sandwiches (left / top) and little killers (right / bottom). */
export function OutsideClues({ puzzle: p }: { puzzle: Puzzle }) {
  const span = `(100% - ${OUTSIDE_PAD * 2}px)`;
  const along = (k: number) => `calc(${OUTSIDE_PAD}px + ${span} * ${(k + 0.5) / 9})`;
  const tag = "absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-mono text-[11px] font-semibold leading-none text-ink/80";
  return (
    <>
      {p.sandwiches.map((s, k) => (
        <span
          key={`s${k}`}
          className={tag}
          style={
            s.kind === "row"
              ? { left: OUTSIDE_PAD / 2, top: along(s.index) }
              : { top: OUTSIDE_PAD / 2, left: along(s.index) }
          }
          title="Sandwich clue"
        >
          <span className="rounded-md bg-accent/15 px-1 py-0.5 text-accent">{s.sum}</span>
        </span>
      ))}
      {p.littleKillers.map((lk, k) => {
        const glyph = lk.side === "right" ? (lk.dir === -1 ? "↖" : "↙") : lk.dir === -1 ? "↖" : "↗";
        return (
          <span
            key={`k${k}`}
            className={tag}
            style={
              lk.side === "right"
                ? { left: `calc(100% - ${OUTSIDE_PAD / 2}px)`, top: along(lk.index) }
                : { top: `calc(100% - ${OUTSIDE_PAD / 2}px)`, left: along(lk.index) }
            }
            title="Little killer clue"
          >
            {lk.sum}
            <span className="text-[13px] text-accent">{glyph}</span>
          </span>
        );
      })}
    </>
  );
}
