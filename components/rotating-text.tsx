"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

export function RotatingText({ lines }: { lines: string[] }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (lines.length < 2) return;
    const t = setInterval(() => setI((v) => (v + 1) % lines.length), 3200);
    return () => clearInterval(t);
  }, [lines.length]);

  return (
    <span className="relative inline-block">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={i}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.28 }}
          className="inline-block"
        >
          {lines[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
