import { StickyHeader } from "./StickyHeader";
import { ThemeToggle } from "./ThemeToggle";
import { NavLinks } from "./NavLinks";
import { MobileNav } from "./MobileNav";

export function Nav() {
  return (
    <StickyHeader>
      <nav aria-label="Main" className="mx-auto max-w-3xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <a
          href="/#top"
          className="group shrink-0 whitespace-nowrap text-sm font-medium tracking-tight text-ink hover:text-accent transition-colors"
        >
          <span className="inline-block text-accent opacity-70 transition duration-300 group-hover:opacity-100 group-hover:-rotate-12">
            /
          </span>{" "}
          Amol Harsh
        </a>
        <div className="flex items-center">
          <NavLinks />
          <ThemeToggle />
          <MobileNav />
        </div>
      </nav>
    </StickyHeader>
  );
}
