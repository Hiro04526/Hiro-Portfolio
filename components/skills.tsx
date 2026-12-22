import { skillGroups } from "@/lib/data";
import { Reveal } from "@/components/reveal";

export function Skills() {
  return (
    <section id="skills" className="section border-t border-line">
      <div className="container">
        <Reveal>
          <p className="eyebrow mb-3">03 — Toolbox</p>
          <h2 className="max-w-2xl font-display text-4xl font-semibold tracking-tight md:text-5xl">
            What I work with.
          </h2>
        </Reveal>

        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
          {skillGroups.map((g, i) => (
            <Reveal key={g.label} delay={i * 0.06} className="bg-bg">
              <div className="h-full p-7">
                <h3 className="eyebrow mb-4 !text-accent">{g.label}</h3>
                <ul className="flex flex-wrap gap-2">
                  {g.items.map((item) => (
                    <li key={item} className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
