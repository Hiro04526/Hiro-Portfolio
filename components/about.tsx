import Image from "next/image";
import { GraduationCap } from "lucide-react";
import { education, interests, workStyle } from "@/lib/data";
import { Reveal } from "@/components/reveal";

export function About() {
  return (
    <section id="about" className="section border-t border-line bg-surface/60 backdrop-blur-sm">
      <div className="container grid items-center gap-12 md:grid-cols-12 md:gap-16">
        <Reveal className="md:col-span-5">
          <div className="relative mx-auto aspect-[4/5] max-w-sm -rotate-2 overflow-hidden rounded-2xl border-4 border-bg shadow-xl shadow-accent/20 ring-1 ring-ink/10 transition-transform duration-300 hover:rotate-0">
            <Image
              src="/assets/myimage.JPG"
              alt="Portrait of Hiro Ishikawa"
              fill
              sizes="(min-width: 768px) 40vw, 90vw"
              className="object-cover"
            />
          </div>
        </Reveal>

        <Reveal delay={0.1} className="md:col-span-7">
          <p className="eyebrow mb-3">02 — About</p>
          <h2 className="font-display text-4xl font-semibold tracking-tight md:text-5xl">
            Hi, I&apos;m Hiro.
          </h2>
          <div className="mt-6 space-y-4 text-lg leading-relaxed text-muted">
            <p>
              I&apos;m a Computer Science graduate of De La Salle University Manila who loves solving
              problems — whether that&apos;s designing an interface that feels obvious, writing code
              that holds up, or bringing a technical idea to life in a way people enjoy using.
            </p>
            <p>
              Easy to work with, serious about the details. I work across the stack, from data models
              and auth to interaction design and motion.
            </p>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {workStyle.map((w) => (
              <div
                key={w.title}
                className="rounded-xl border border-line bg-bg p-4 transition-transform duration-200 hover:-translate-y-1"
              >
                <p className="font-display font-semibold text-accent">{w.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{w.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex items-start gap-4 rounded-xl border border-line bg-bg p-5">
            <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden />
            <div>
              <p className="font-medium">{education.degree}</p>
              <p className="text-sm text-muted">{education.school}</p>
              <p className="mt-1 text-sm text-muted">{education.detail}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="eyebrow mr-1">Off the clock</span>
            {interests.map((i) => (
              <span key={i} className="chip">
                {i}
              </span>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
