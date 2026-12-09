import { talks } from "@/content/data";
import { Section } from "./Section";
import { Reveal } from "./Reveal";

export function Talks() {
  return (
    <Section id="talks" title="Talks & Presentations" kicker="Conference presentations">
      <ol className="space-y-4 sm:space-y-5">
        {talks.map((t, i) => (
          <Reveal as="li" key={t.title + t.date} delay={i * 70}>
            <article className="card group flex gap-3 sm:gap-4 p-4 sm:p-6">
              {/* Decorative; hidden on phones so the long date chip has the full card width. */}
              <span
                aria-hidden="true"
                className="hidden sm:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent/20 bg-accent/10 text-accent"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-4 w-4"
                >
                  <path d="M3 3h18v12H3z" />
                  <path d="M12 15v6M9 21h6M8 8l3 3 5-5" />
                </svg>
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1.5">
                  <h3 className="font-medium leading-snug text-ink transition-colors duration-300 group-hover:text-accent">
                    {t.title}
                  </h3>
                  <span className="chip font-mono shrink-0">{t.date}</span>
                </div>
                <p className="mt-1.5 text-sm text-muted">
                  <span className="text-accent">{t.kind}</span>
                  <span className="mx-2 text-line">·</span>
                  {t.venue}
                </p>
                <p className="mt-1 text-sm text-faint">{t.location}</p>
                {t.href && (
                  <a href={t.href} target="_blank" rel="noreferrer" className="chip mt-3">
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      className="h-3 w-3"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z" />
                    </svg>
                    workshop page
                  </a>
                )}
              </div>
            </article>
          </Reveal>
        ))}
      </ol>
    </Section>
  );
}
