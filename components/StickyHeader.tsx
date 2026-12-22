"use client";

import { useEffect, useRef } from "react";

/** The sticky header: clear at the top of the page, frosted once content scrolls under it. */
export function StickyHeader({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const onScroll = () => ref.current?.toggleAttribute("data-scrolled", window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header ref={ref} className="site-header">
      {children}
    </header>
  );
}
