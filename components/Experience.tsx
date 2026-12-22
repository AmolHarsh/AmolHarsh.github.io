import { experience } from "@/content/data";
import { Section } from "./Section";
import { Logo } from "./Logo";
import { Reveal } from "./Reveal";
import { Timeline, TimelineNode } from "./Timeline";

export function Experience() {
  return (
    <Section id="experience" title="Experience" kicker="Research positions">
      <Timeline>
        {experience.map((e) => (
          <Reveal as="li" key={e.role + e.org} className="relative">
            <TimelineNode />
            <article className="card group grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 sm:gap-x-5 p-4 sm:p-6">
              <Logo src={e.logo} alt={e.org} />
              <div>
                <div className="flex flex-col sm:flex-row sm:justify-between gap-x-6 gap-y-1">
                  <h3 className="text-base sm:text-lg font-medium leading-snug text-ink transition-colors duration-300 group-hover:text-accent">
                    {e.role}
                    <span className="hidden text-faint sm:inline"> · </span>
                    <span className="block text-muted sm:inline">{e.org}</span>
                  </h3>
                  <span className="date sm:pt-1">{e.period}</span>
                </div>
                <p className="mt-1.5 text-sm text-faint">
                  {e.advisor}
                  <span className="sep">·</span>
                  {e.location}
                </p>
              </div>
              {/* Full card width on phones, under the title from sm up. */}
              <ul className="col-span-2 mt-3 space-y-2 text-muted leading-relaxed text-[0.95rem] sm:col-span-1 sm:col-start-2">
                {e.bullets.map((b, j) => (
                  <li key={j} className="pl-4 relative">
                    <span className="absolute left-0 top-[0.65rem] h-1 w-1 rounded-full bg-faint transition-colors duration-300 group-hover:bg-accent" />
                    {b}
                  </li>
                ))}
              </ul>
            </article>
          </Reveal>
        ))}
      </Timeline>
    </Section>
  );
}
