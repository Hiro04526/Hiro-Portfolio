"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowDown, Download } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa";
import { site } from "@/lib/data";

export function Hero() {
  const reduce = useReducedMotion();
  const fade = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 20 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.6, delay, ease: [0.21, 0.6, 0.35, 1] as const },
        };

  return (
    <section id="top" className="relative overflow-hidden pt-32 pb-20 md:pt-44 md:pb-28">
      <div className="bg-dots pointer-events-none absolute inset-0 -z-10" aria-hidden />
      <div
        className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-accent/15 blur-3xl"
        aria-hidden
      />

      <div className="container">
        <motion.div {...fade(0)} className="mb-8 inline-flex items-center gap-2.5 rounded-full border border-line bg-surface/70 px-3.5 py-1.5">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-pulse-dot rounded-full bg-emerald-500" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span className="font-mono text-xs text-muted">{site.availability}</span>
        </motion.div>

        <motion.p {...fade(0.05)} className="eyebrow mb-4">
          {site.name}
        </motion.p>

        <motion.h1
          {...fade(0.12)}
          className="max-w-4xl font-display text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl md:text-7xl"
        >
          {site.headline[0]}{" "}
          <span className="text-accent">{site.headline[1]}</span>
        </motion.h1>

        <motion.p {...fade(0.2)} className="mt-7 max-w-2xl text-lg leading-relaxed text-muted md:text-xl">
          {site.intro}
        </motion.p>

        <motion.div {...fade(0.28)} className="mt-10 flex flex-wrap items-center gap-3">
          <a href="#work" className="btn-primary">
            See my work <ArrowDown className="h-4 w-4" />
          </a>
          <a href={site.resume} target="_blank" rel="noopener noreferrer" className="btn-ghost">
            <Download className="h-4 w-4" /> Resume
          </a>
          <div className="ml-1 flex items-center gap-1">
            <a
              href={site.socials.github}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="GitHub"
              className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-ink"
            >
              <FaGithub className="h-5 w-5" />
            </a>
            {site.socials.linkedin && (
              <a
                href={site.socials.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn"
                className="grid h-10 w-10 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-ink"
              >
                <FaLinkedin className="h-5 w-5" />
              </a>
            )}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
