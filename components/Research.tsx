import Link from "next/link";
import { projects } from "@/content/data";
import { Section } from "./Section";
import { ProjectItem } from "./ProjectItem";
import { Reveal } from "./Reveal";

export function Research() {
  const featured = projects.filter((p) => p.featured);
  const rest = projects.length - featured.length;

  return (
    <Section id="projects" title="Projects" kicker="Selected research">
      <ol className="space-y-4 sm:space-y-5">
        {featured.map((p, i) => (
          <ProjectItem key={p.slug} p={p} delay={i * 70} />
        ))}
      </ol>

      {rest > 0 && (
        <Reveal className="mt-7">
          <Link href="/projects" className="pill group">
            View all {projects.length} projects
            <span aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1">
              →
            </span>
          </Link>
        </Reveal>
      )}
    </Section>
  );
}
