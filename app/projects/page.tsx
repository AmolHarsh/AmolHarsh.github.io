import type { Metadata } from "next";
import Link from "next/link";
import { projects, profile } from "@/content/data";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { ProjectItem } from "@/components/ProjectItem";
import { ScrollProgress } from "@/components/ScrollProgress";
import { BackToTop } from "@/components/BackToTop";

export const metadata: Metadata = {
  title: `Projects — ${profile.name}`,
  description: `Research projects by ${profile.name}: 3D vision, video world models, medical imaging, and robotics.`,
};

export default function ProjectsPage() {
  return (
    <>
      <ScrollProgress />
      <Nav />
      <div className="overflow-x-clip">
        <main id="content" className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="pt-12 sm:pt-20 pb-8 sm:pb-10">
            <Link href="/#projects" className="pill group rise">
              <span aria-hidden="true" className="transition-transform duration-300 group-hover:-translate-x-1">
                ←
              </span>
              Back
            </Link>
            <div className="text-xs uppercase tracking-[0.2em] text-accent mt-8 mb-2 rise" style={{ animationDelay: "60ms" }}>
              All research projects
            </div>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink rise" style={{ animationDelay: "110ms" }}>
              Projects
            </h1>
            <span className="heading-bar rise" aria-hidden="true" style={{ animationDelay: "160ms" }} />
            <p className="mt-5 max-w-2xl text-muted leading-relaxed rise" style={{ animationDelay: "200ms" }}>
              Work spanning 3D scene understanding and multimodal models, video world models,
              medical image analysis, and socially aware robot navigation.
            </p>
          </div>

          <ol className="space-y-4 sm:space-y-5 pb-6">
            {projects.map((p) => (
              <ProjectItem key={p.slug} p={p} />
            ))}
          </ol>
        </main>
        <BackToTop />
      </div>
      <Footer />
    </>
  );
}
