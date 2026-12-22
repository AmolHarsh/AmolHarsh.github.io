import type { Metadata } from "next";
import { profile } from "@/content/data";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: `Page not found — ${profile.name}`,
};

export default function NotFound() {
  return (
    <>
      <Nav />
      <main id="content" className="mx-auto flex min-h-[75vh] max-w-3xl flex-col justify-center px-4 sm:px-6">
        <p className="rise font-mono text-sm text-warn">404 · diverged</p>
        <h1 className="rise mt-3 text-4xl font-semibold tracking-tight text-ink sm:text-5xl" style={{ animationDelay: "60ms" }}>
          Page not found
        </h1>
        <p className="rise mt-4 max-w-md leading-relaxed text-muted" style={{ animationDelay: "120ms" }}>
          That step landed off the surface. There is no page at this address.
        </p>
        <div className="rise mt-7" style={{ animationDelay: "180ms" }}>
          {/* A plain link: this page is also served for addresses the router does not know. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/" className="pill group">
            <span aria-hidden="true" className="transition-transform duration-300 group-hover:-translate-x-1">
              ←
            </span>
            Back to the home page
          </a>
        </div>
      </main>
    </>
  );
}
