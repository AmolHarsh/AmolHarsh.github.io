import { profile } from "@/content/data";
import { GitHubIcon, LinkedInIcon, ScholarIcon, PinIcon } from "./Icons";
import { CopyEmail } from "./CopyEmail";

const social = [
  { href: profile.links.scholar, label: "Google Scholar", Icon: ScholarIcon },
  { href: profile.links.github, label: "GitHub", Icon: GitHubIcon },
  { href: profile.links.linkedin, label: "LinkedIn", Icon: LinkedInIcon },
];

export function Hero() {
  return (
    <section id="top" className="pt-12 sm:pt-20 pb-10 sm:pb-12">
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:gap-10">
        <div className="flex-1 min-w-0">
          {profile.badge && (
            <div className="badge mb-5 text-xs text-muted rise" style={{ animationDelay: "40ms" }}>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
              {profile.badge}
            </div>
          )}

          <h1
            className="text-4xl sm:text-5xl font-semibold tracking-tight text-ink rise"
            style={{ animationDelay: "90ms" }}
          >
            {profile.name}
          </h1>
          <p className="mt-3 text-lg text-muted rise" style={{ animationDelay: "150ms" }}>
            {profile.tagline}
          </p>
        </div>

        <div className="mb-7 sm:mb-0 shrink-0 self-start sm:self-auto rise" style={{ animationDelay: "120ms" }}>
          <div className="avatar-ring">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={profile.avatar}
              alt={profile.name}
              className="block h-36 w-36 sm:h-48 sm:w-48 rounded-full object-cover border-[3px] border-canvas"
            />
          </div>
        </div>
      </div>

      <p className="mt-7 max-w-2xl text-muted leading-relaxed rise" style={{ animationDelay: "210ms" }}>
        {profile.blurb}
      </p>

      <div className="mt-7 flex flex-wrap items-center gap-2.5 rise" style={{ animationDelay: "270ms" }}>
        <CopyEmail email={profile.email} />
        {social.map(({ href, label, Icon }) => (
          <a key={label} href={href} target="_blank" rel="noreferrer" className="pill group">
            <Icon className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5" />
            {label}
          </a>
        ))}
        <span className="ml-1 inline-flex items-center gap-1.5 text-sm text-faint">
          <PinIcon className="h-3.5 w-3.5" />
          {profile.location}
        </span>
      </div>

      <div className="mt-6 flex flex-wrap gap-2 rise" style={{ animationDelay: "330ms" }}>
        {profile.interests.map((tag) => (
          <span
            key={tag}
            className="chip transition-colors duration-300 hover:border-[var(--card-border-hover)] hover:text-accent"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-accent/70" aria-hidden="true" />
            {tag}
          </span>
        ))}
      </div>
    </section>
  );
}
