"use client";

import { useEffect, useRef, useState } from "react";

/*
 * One observer for the whole page. Items that come into view together are
 * staggered from top to bottom; an item arriving alone appears at once, however
 * far down its list it is.
 */
const STAGGER_MS = 80;
const waiting = new Map<Element, (delay: number) => void>();
let observer: IntersectionObserver | null = null;

function watch(el: Element, show: (delay: number) => void) {
  observer ??= new IntersectionObserver(
    (entries) => {
      entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        .forEach((e, i) => {
          waiting.get(e.target)?.(i * STAGGER_MS);
          waiting.delete(e.target);
          observer?.unobserve(e.target);
        });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
  );
  waiting.set(el, show);
  observer.observe(el);
  return () => {
    waiting.delete(el);
    observer?.unobserve(el);
  };
}

/**
 * Fades/slides children in the first time they scroll into view.
 * Renders visible immediately when the user prefers reduced motion.
 */
export function Reveal({
  children,
  as: Tag = "div",
  className = "",
}: {
  children: React.ReactNode;
  as?: "div" | "li" | "section";
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [delay, setDelay] = useState<number | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDelay(0);
      return;
    }
    return ref.current ? watch(ref.current, setDelay) : undefined;
  }, []);

  return (
    <Tag
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ref={ref as any}
      data-shown={delay !== null}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
      className={`reveal ${className}`}
    >
      {children}
    </Tag>
  );
}
