"use client";

import { useEffect, useState } from "react";
import { confetti } from "@/lib/confetti";

const SEQ = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

// Konami code: ↑ ↑ ↓ ↓ ← → ← → B A
export function EasterEgg() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let i = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      i = k === SEQ[i] ? i + 1 : k === SEQ[0] ? 1 : 0;
      if (i === SEQ.length) {
        i = 0;
        confetti();
        setShow(true);
        clearTimeout(timer);
        timer = setTimeout(() => setShow(false), 4000);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(timer);
    };
  }, []);

  if (!show) return null;
  return (
    <div
      role="status"
      className="fixed bottom-6 left-1/2 z-[60] -translate-x-1/2 rounded-full border border-line bg-bg px-5 py-3 font-mono text-sm shadow-xl shadow-accent/20"
    >
      🎮 Achievement unlocked: you found the secret
    </div>
  );
}
