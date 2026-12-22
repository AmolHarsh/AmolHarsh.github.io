"use client";

import { useEffect, useRef } from "react";
import { navItems, useActiveSection } from "./useActiveSection";

/**
 * Inline section links, tablet width and up (phones get MobileNav instead).
 * A single highlight glides to the link of the section being read.
 */
export function NavLinks() {
  const active = useActiveSection();
  const list = useRef<HTMLUListElement>(null);
  const glide = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ul = list.current;
    const el = glide.current;
    if (!ul || !el) return;

    const place = () => {
      const link = active && ul.querySelector<HTMLElement>(`[data-id="${active}"]`);
      if (!link || !link.offsetWidth) {
        el.style.opacity = "0";
        return;
      }
      // Coming out of hiding: appear at the link instead of flying in from the last one.
      const hidden = el.style.opacity !== "1";
      if (hidden) el.style.transition = "opacity 0.3s ease";
      el.style.width = `${link.offsetWidth}px`;
      el.style.translate = `${link.offsetLeft}px 0`;
      el.style.opacity = "1";
      if (hidden) {
        void el.offsetWidth; // commit the jump before gliding is switched back on
        el.style.transition = "";
      }
    };

    place();
    const ro = new ResizeObserver(place);
    ro.observe(ul);
    return () => ro.disconnect();
  }, [active]);

  return (
    <div className="relative hidden md:block">
      <span ref={glide} className="nav-glide" aria-hidden="true" />
      <ul ref={list} className="flex items-center gap-0.5 text-sm text-muted">
        {navItems.map((it) => {
          const on = active === it.id;
          return (
            <li key={it.id}>
              <a
                href={`/#${it.id}`}
                data-id={it.id}
                aria-current={on ? "true" : undefined}
                className={`relative block rounded-[0.6rem] px-3 py-1.5 whitespace-nowrap transition-colors duration-300 ${
                  on ? "text-accent" : "hover:text-ink"
                }`}
              >
                {it.label}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
