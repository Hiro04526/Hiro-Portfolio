"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";

// The game only loads when someone finds it.
const SudokuGame = dynamic(() => import("@/components/sudoku-game").then((m) => m.SudokuGame), {
  ssr: false,
});

const SEQ = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

/**
 * Opens the Sudoku Mix game via:
 *  - the Konami code on a keyboard (↑ ↑ ↓ ↓ ← → ← → B A), or
 *  - tapping the "Hiro." logo 5 times quickly (works on phones; navbar fires "open-game").
 */
export function EasterEgg() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    let i = 0;
    const onKey = (e: KeyboardEvent) => {
      // browser autofill fires keydown events with no `key`; ignore those
      if (typeof e.key !== "string") return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      i = k === SEQ[i] ? i + 1 : k === SEQ[0] ? 1 : 0;
      if (i === SEQ.length) {
        i = 0;
        setOpen(true);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-game", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-game", onOpen);
    };
  }, []);

  return open ? <SudokuGame onClose={close} /> : null;
}
