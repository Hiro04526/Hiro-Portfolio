"use client";

import { MotionConfig } from "framer-motion";

// reducedMotion="user" turns off transform animations for people who ask for
// reduced motion, without changing the server-rendered markup (no hydration mismatch).
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
