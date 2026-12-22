import { education, skills, awards } from "@/content/data";
import { Section } from "./Section";
import { Logo } from "./Logo";
import { Reveal } from "./Reveal";
import { Timeline, TimelineNode } from "./Timeline";

export function Education() {
  return (
    <Section id="education" title="Education" kicker="Academic background">
      <Timeline>
        {education.map((ed) => (
          <Reveal as="li" key={ed.school} className="relative">
            <TimelineNode />
            <article className="card group grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 sm:gap-x-5 p-4 sm:p-6">
              <Logo src={ed.logo} alt={ed.school} />
              <div>
                <div className="flex flex-col sm:flex-row sm:justify-between gap-x-6 gap-y-1">
                  <h3 className="text-base sm:text-lg font-medium leading-snug text-ink transition-colors duration-300 group-hover:text-accent">
                    {ed.school}
                  </h3>
                  <span className="date sm:pt-1">{ed.period}</span>
                </div>
                <p className="mt-1.5 text-sm text-muted">
                  {ed.degree}
                  {ed.advisor && (
                    <>
                      <span className="sep">·</span>
                      <span className="text-faint">Advised by </span>
                      {ed.advisor}
                    </>
                  )}
                </p>
                <p className="mt-0.5 text-sm text-faint">
                  {ed.gpa && `GPA ${ed.gpa} · `}
                  {ed.location}
                </p>
              </div>
              {ed.notes.length > 0 && (
                <ul className="col-span-2 mt-3 space-y-1.5 text-muted text-[0.92rem] sm:col-span-1 sm:col-start-2">
                  {ed.notes.map((n, j) => (
                    <li key={j} className="pl-4 relative">
                      <span className="absolute left-0 top-[0.6rem] h-1 w-1 rounded-full bg-faint transition-colors duration-300 group-hover:bg-accent" />
                      {n}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          </Reveal>
        ))}
      </Timeline>

      <div className="mt-6 grid gap-4 sm:mt-8 sm:grid-cols-2 sm:gap-5">
        <Reveal>
          <div className="card h-full p-5 sm:p-6">
            <h3 className="mb-4 text-xs uppercase tracking-[0.2em] text-accent">Skills</h3>
            <dl className="space-y-4">
              {Object.entries(skills).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-medium text-faint">{k}</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {v.map((s) => (
                      <span key={s} className="chip">
                        {s}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
        <Reveal>
          <div className="card h-full p-5 sm:p-6">
            <h3 className="mb-4 text-xs uppercase tracking-[0.2em] text-accent">Awards</h3>
            <ul className="space-y-3 text-sm text-muted">
              {awards.map((a, i) => (
                <li key={i} className="relative pl-6 leading-relaxed">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="absolute left-0 top-[0.2rem] h-4 w-4 text-accent"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="9" r="6" />
                    <path d="m8.5 13.5-1.5 7.5 5-3 5 3-1.5-7.5" />
                  </svg>
                  {a}
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
