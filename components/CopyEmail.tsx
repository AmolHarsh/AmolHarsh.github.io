"use client";

import { useEffect, useRef, useState } from "react";
import { MailIcon } from "./Icons";

/** Email pill: a click copies the address and the envelope turns into a drawn check mark. */
export function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(e: React.MouseEvent) {
    // Let modifier-clicks and middle-clicks open the mail client normally.
    if (e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  }

  return (
    <a
      href={`mailto:${email}`}
      onClick={copy}
      title="Click to copy"
      data-copied={copied || undefined}
      className="pill copy-pill group"
    >
      <span className="relative h-3.5 w-3.5" aria-hidden="true">
        <MailIcon className="copy-mail absolute inset-0 h-3.5 w-3.5" />
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="copy-check absolute inset-0 h-3.5 w-3.5"
        >
          <path d="M20 6 9 17l-5-5" pathLength="1" />
        </svg>
      </span>
      {/* Both labels share one cell, so the pill keeps its width when they swap. */}
      <span className="grid">
        <span className="copy-label col-start-1 row-start-1">{email}</span>
        <span className="copy-done col-start-1 row-start-1" aria-hidden="true">
          Copied to clipboard
        </span>
      </span>
      <span className="sr-only" role="status">
        {copied ? "Email address copied" : ""}
      </span>
    </a>
  );
}
