import Image from "next/image";
import { ArrowUpRight, Check, Swords } from "lucide-react";
import { projects } from "@/lib/data";
import { Reveal } from "@/components/reveal";
import { Tilt } from "@/components/tilt";

export function Projects() {
  return (
    <section id="work" className="section border-t border-line">
      <div className="container">
        <Reveal>
          <p className="eyebrow mb-3">01 — Selected work</p>
          <h2 className="max-w-2xl font-display text-4xl font-semibold tracking-tight md:text-5xl">
            Things I&apos;ve built and shipped.
          </h2>
        </Reveal>

        <div className="mt-14 space-y-20 md:space-y-28">
          {projects.map((p, i) => (
            <Reveal key={p.id}>
              <article className="grid items-center gap-8 md:grid-cols-12 md:gap-12">
                <div className={`md:col-span-7 ${i % 2 === 1 ? "md:order-2" : ""}`}>
                  <Tilt className="group overflow-hidden rounded-2xl border border-line bg-surface shadow-xl shadow-ink/10 ring-1 ring-ink/5">
                    <div className="relative aspect-[16/10]">
                      <Image
                        src={p.image}
                        alt={`${p.title} screenshot`}
                        fill
                        sizes="(min-width: 768px) 58vw, 100vw"
                        className="object-cover object-top transition-transform duration-700 group-hover:scale-[1.04]"
                      />
                    </div>
                  </Tilt>
                </div>

                <div className={`md:col-span-5 ${i % 2 === 1 ? "md:order-1" : ""}`}>
                  <div className="mb-3 flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm text-accent">0{i + 1}</span>
                    <span className="eyebrow">{p.kind}</span>
                    {p.status && <span className="chip !py-0.5">{p.status}</span>}
                  </div>
                  <h3 className="font-display text-3xl font-semibold tracking-tight">{p.title}</h3>
                  <p className="mt-2 text-lg text-ink/80">{p.tagline}</p>
                  <p className="mt-4 leading-relaxed text-muted">{p.summary}</p>

                  <ul className="mt-5 space-y-2">
                    {p.highlights.map((h) => (
                      <li key={h} className="flex gap-2.5 text-sm text-ink/85">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                        {h}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-5 flex gap-3 rounded-xl border border-accent/30 bg-accent/5 p-3.5 text-sm">
                    <Swords className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                    <p>
                      <span className="eyebrow mr-2 !text-accent">Boss fight</span>
                      {p.boss}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-2">
                    {p.stack.map((s) => (
                      <span key={s} className="chip">
                        {s}
                      </span>
                    ))}
                  </div>

                  {p.links.length > 0 && (
                    <div className="mt-7 flex flex-wrap gap-3">
                      {p.links.map((l) => (
                        <a
                          key={l.href}
                          href={l.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary"
                        >
                          {l.label} <ArrowUpRight className="h-4 w-4" />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
