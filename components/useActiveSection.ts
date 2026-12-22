import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export const navItems = [
  { id: "experience", label: "Experience" },
  { id: "publications", label: "Publications" },
  { id: "talks", label: "Talks" },
  { id: "projects", label: "Projects" },
  { id: "education", label: "Education" },
];

/**
 * Scroll-spy: the id of the section whose top most recently passed under the
 * sticky nav. The separate projects page counts as "projects" throughout.
 */
export function useActiveSection() {
  const onProjectsPage = usePathname().startsWith("/projects");
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (onProjectsPage) return;
    const sections = navItems
      .map((i) => document.getElementById(i.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (!sections.length) return;

    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.scrollY + 100;
      let current: string | null = null;
      for (const s of sections) {
        if (s.offsetTop <= line) current = s.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [onProjectsPage]);

  return onProjectsPage ? "projects" : active;
}
