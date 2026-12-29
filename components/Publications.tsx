import { publications } from "@/content/data";
import { Section } from "./Section";
import { Reveal } from "./Reveal";
import { LinkGlyph } from "./Icons";
import { PaperArt } from "./PaperArt";
import { ArtStage } from "./ArtStage";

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

/** Where the title and picture lead: the project page if there is one, else the paper. */
function mainLink(links: { label: string; href: string }[]) {
  return links.find((l) => l.label === "project page") ?? links.find((l) => l.label === "arXiv" || l.label === "paper");
}

export function Publications() {
  return (
    <Section id="publications" title="Publications" kicker="Peer-reviewed & under review">
      <ol className="space-y-4 sm:space-y-5">
        {publications.map((p, idx) => {
          const main = mainLink(p.links);
          const art = (
            <ArtStage className="aspect-[16/10]">
              <PaperArt kind={p.art} />
            </ArtStage>
          );
          return (
            <Reveal as="li" key={p.title}>
              <article className="card group flex flex-col sm:flex-row gap-4 sm:gap-5 p-4 sm:p-5">
                <div className="relative shrink-0 sm:w-56">
                  {main ? (
                    // The title is the same link, so this one stays out of the tab order.
                    <a href={main.href} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true" className="block">
                      {art}
                    </a>
                  ) : (
                    art
                  )}
                  <span className="pointer-events-none absolute left-2 top-2 inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-accent/25 bg-[var(--card-bg)] px-1.5 font-mono text-[0.7rem] text-accent shadow-sm">
                    {idx + 1}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium leading-snug text-ink transition-colors duration-300 group-hover:text-accent">
                    {main ? (
                      <a href={main.href} target="_blank" rel="noreferrer" className="title-link">
                        {p.title}
                      </a>
                    ) : (
                      p.title
                    )}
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
          );
        })}
      </ol>
    </Section>
  );
}
