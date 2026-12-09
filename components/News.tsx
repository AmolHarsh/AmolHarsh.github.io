import { news } from "@/content/data";
import { Reveal } from "./Reveal";

export function News() {
  return (
    <section id="news" className="pb-4 sm:pb-6">
      {/* Reveal and .card stay on separate elements: both set `transition`. */}
      <Reveal>
        <div className="card p-5 sm:p-7">
          <h2 className="mb-5 text-xs uppercase tracking-[0.2em] text-accent">News</h2>
          <ol className="timeline space-y-4">
            {news.map((n, i) => (
              <li key={n.date + i} className="relative pl-7 sm:flex sm:gap-4">
                <span className={`tl-dot ${i === 0 ? "live" : ""}`} aria-hidden="true" />
                <span className="block font-mono text-xs text-faint shrink-0 sm:w-20 sm:pt-[3px]">{n.date}</span>
                <p className="mt-0.5 sm:mt-0 text-[0.95rem] leading-relaxed text-muted">{n.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </Reveal>
    </section>
  );
}
