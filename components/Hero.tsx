import { profile } from "@/content/data";
import { GitHubIcon, LinkedInIcon, ScholarIcon, PinIcon } from "./Icons";
import { CopyEmail } from "./CopyEmail";
import { Portrait } from "./Portrait";

const social = [
  { href: profile.links.scholar, label: "Google Scholar", short: "Scholar", Icon: ScholarIcon },
  { href: profile.links.github, label: "GitHub", short: "GitHub", Icon: GitHubIcon },
  { href: profile.links.linkedin, label: "LinkedIn", short: "LinkedIn", Icon: LinkedInIcon },
];

/** The name, rising letter by letter. Read out (and indexed) as plain text. */
function Name({ children }: { children: string }) {
  let n = 0;
  return (
    <h1 className="text-[2.6rem] leading-[1.08] sm:text-6xl font-semibold tracking-tight text-ink" aria-label={children}>
      {children.split(" ").map((word, w) => (
        <span key={w} aria-hidden="true">
          {w > 0 && " "}
          <span className="inline-block whitespace-nowrap">
            {Array.from(word).map((letter, i) => (
              <span key={i} className="letter" style={{ animationDelay: `${90 + n++ * 38}ms` }}>
                {letter}
              </span>
            ))}
          </span>
        </span>
      ))}
    </h1>
  );
}

export function Hero() {
  return (
    <section id="top" className="pt-10 sm:pt-20 pb-10 sm:pb-12">
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:gap-10">
        <div className="flex-1 min-w-0">
          {profile.badge && (
            <a
              href={profile.badgeHref}
              target="_blank"
              rel="noreferrer"
              className="badge group mb-5 text-xs text-muted transition-colors duration-300 hover:text-ink rise"
              style={{ animationDelay: "40ms" }}
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
              {profile.badge}
              <span aria-hidden="true" className="text-faint transition-transform duration-300 group-hover:translate-x-0.5">
                →
              </span>
            </a>
          )}

          <Name>{profile.name}</Name>
          <div
            className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-muted rise"
            style={{ animationDelay: "300ms" }}
          >
            <p className="text-lg">{profile.tagline}</p>
            <span className="inline-flex items-center gap-1.5 text-sm text-faint">
              <PinIcon className="h-3.5 w-3.5" />
              {profile.location}
            </span>
          </div>
        </div>

        <div className="mb-7 sm:mb-0 shrink-0 self-start sm:self-auto rise" style={{ animationDelay: "60ms" }}>
          <Portrait src={profile.avatar} clips={profile.avatarClips} alt={profile.name} />
        </div>
      </div>

      <p className="mt-7 sm:mt-9 max-w-2xl text-muted leading-relaxed rise" style={{ animationDelay: "380ms" }}>
        {profile.blurb}
      </p>

      <div className="mt-7 flex flex-wrap items-center gap-2.5 rise" style={{ animationDelay: "450ms" }}>
        <CopyEmail email={profile.email} />
        {social.map(({ href, label, short, Icon }) => (
          <a key={label} href={href} aria-label={label} target="_blank" rel="noreferrer" className="pill group">
            <Icon className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-y-0.5" />
            {/* Short on phones, so the three links share a row. */}
            <span className="sm:hidden">{short}</span>
            <span className="hidden sm:inline">{label}</span>
          </a>
        ))}
      </div>

      {/* Narrower than the column, so the four topics sit two by two. */}
      <div className="mt-6 flex max-w-[34rem] flex-wrap gap-2 rise" style={{ animationDelay: "520ms" }}>
        {profile.interests.map((tag) => (
          <span key={tag} className="chip">
            <span className="h-1.5 w-1.5 rounded-full bg-accent/70" aria-hidden="true" />
            {tag}
          </span>
        ))}
      </div>
    </section>
  );
}
