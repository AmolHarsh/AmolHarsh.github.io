import type { projects } from "@/content/data";
import { Reveal } from "./Reveal";
import { LinkGlyph } from "./Icons";

type Project = (typeof projects)[number];

export function ProjectItem({ p, delay = 0 }: { p: Project; delay?: number }) {
  return (
    <Reveal as="li" delay={delay}>
      <article className={`card group p-5 sm:p-6 ${p.featured ? "card-accent" : ""}`}>
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
          <h3 className="text-base sm:text-lg font-medium leading-snug text-ink transition-colors duration-300 group-hover:text-accent">
            {p.title}
          </h3>
          <span className="chip font-mono shrink-0">{p.period}</span>
        </div>
        <div className="mt-1.5 text-sm text-faint">
          <span className="text-muted">{p.role}</span>
          <span className="mx-2 text-line">·</span>
          {p.advisor}, {p.affiliation}
          <span className="mx-2 text-line">·</span>
          <span className="text-accent">{p.status}</span>
        </div>
        <ul className="mt-3 space-y-2 text-muted leading-relaxed text-[0.95rem]">
          {p.bullets.map((b, i) => (
            <li key={i} className="pl-4 relative">
              <span className="absolute left-0 top-[0.65rem] h-1 w-1 rounded-full bg-faint transition-colors duration-300 group-hover:bg-accent" />
              {b}
            </li>
          ))}
        </ul>
        {p.links.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {p.links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="chip">
                <LinkGlyph label={l.label} />
                {l.label}
              </a>
            ))}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {p.tags.map((t) => (
            <span
              key={t}
              className="rounded-md bg-accent/[0.07] px-2 py-0.5 font-mono text-[0.7rem] text-accent/90"
            >
              {t}
            </span>
          ))}
        </div>
      </article>
    </Reveal>
  );
}
