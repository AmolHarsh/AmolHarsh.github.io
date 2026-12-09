import { experience } from "@/content/data";
import { Section } from "./Section";
import { Logo } from "./Logo";
import { Reveal } from "./Reveal";

export function Experience() {
  return (
    <Section id="experience" title="Experience" kicker="Research positions">
      <ol className="space-y-4 sm:space-y-5">
        {experience.map((e, i) => (
          <Reveal as="li" key={e.role + e.org} delay={i * 70}>
            <article className="card group flex gap-4 sm:gap-5 p-4 sm:p-6">
              <Logo src={e.logo} alt={e.org} />
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
                  <h3 className="text-base sm:text-lg font-medium leading-snug text-ink transition-colors duration-300 group-hover:text-accent">
                    {e.role}
                    <span className="text-faint"> · </span>
                    <span className="text-muted">{e.org}</span>
                  </h3>
                  <span className="chip font-mono shrink-0">{e.period}</span>
                </div>
                <p className="mt-1.5 text-sm text-faint">
                  {e.advisor} · {e.location}
                </p>
                <ul className="mt-3 space-y-2 text-muted leading-relaxed text-[0.95rem]">
                  {e.bullets.map((b, j) => (
                    <li key={j} className="pl-4 relative">
                      <span className="absolute left-0 top-[0.65rem] h-1 w-1 rounded-full bg-faint transition-colors duration-300 group-hover:bg-accent" />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </Reveal>
        ))}
      </ol>
    </Section>
  );
}
