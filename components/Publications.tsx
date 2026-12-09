import { publications } from "@/content/data";
import { Section } from "./Section";
import { Reveal } from "./Reveal";
import { LinkGlyph } from "./Icons";

function highlightAuthor(authors: string, me: string) {
  const parts = authors.split(me);
  return parts.flatMap((p, i) =>
    i < parts.length - 1
      ? [p, <span key={i} className="text-accent font-semibold">{me}</span>]
      : [p],
  );
}

function Status({ status }: { status: string }) {
  const review = status === "Under Review";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium not-italic ${
        review ? "border-warn/30 bg-warn/10 text-warn" : "border-accent/30 bg-accent/10 text-accent"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-3 w-3"
        aria-hidden="true"
      >
        {review ? <path d="M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /> : <path d="M20 6 9 17l-5-5" />}
      </svg>
      {status}
    </span>
  );
}

export function Publications() {
  return (
    <Section id="publications" title="Publications" kicker="Peer-reviewed & under review">
      <ol className="space-y-4 sm:space-y-5">
        {publications.map((p, idx) => (
          <Reveal as="li" key={idx} delay={idx * 60}>
            <article className="card group flex gap-3 sm:gap-4 p-4 sm:p-6">
              <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-accent/20 bg-accent/10 font-mono text-xs text-accent">
                {idx + 1}
              </span>
              <div className="flex-1 min-w-0">
                <h3 className="font-medium leading-snug text-ink transition-colors duration-300 group-hover:text-accent">
                  {p.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{highlightAuthor(p.authors, p.me)}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-faint">
                  <span className="italic">{p.venue}</span>
                  <span className="font-mono text-xs">{p.year}</span>
                  {p.status && <Status status={p.status} />}
                  {"note" in p && p.note && <span className="text-xs italic">{p.note}</span>}
                </div>
                {p.links.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {p.links.map((l) => (
                      <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className="chip">
                        <LinkGlyph label={l.label} />
                        {l.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </article>
          </Reveal>
        ))}
      </ol>
    </Section>
  );
}
