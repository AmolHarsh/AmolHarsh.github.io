import { profile } from "@/content/data";
import { GitHubIcon, LinkedInIcon, ScholarIcon, MailIcon } from "./Icons";
import { BackgroundNote } from "./BackgroundNote";

const links = [
  { href: profile.links.scholar, label: "Google Scholar", Icon: ScholarIcon, ext: true },
  { href: profile.links.github, label: "GitHub", Icon: GitHubIcon, ext: true },
  { href: profile.links.linkedin, label: "LinkedIn", Icon: LinkedInIcon, ext: true },
  { href: `mailto:${profile.email}`, label: "Email", Icon: MailIcon, ext: false },
];

export function Footer() {
  return (
    <footer className="mx-auto max-w-3xl px-4 sm:px-6">
      <div className="mt-6 border-t border-line pt-8 pb-10 text-sm text-faint">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span>
            © {new Date().getFullYear()} {profile.name}
          </span>
          <div className="-mr-2.5 flex items-center gap-0.5">
            {links.map(({ href, label, Icon, ext }) => (
              <a
                key={label}
                href={href}
                aria-label={label}
                title={label}
                {...(ext ? { target: "_blank", rel: "noreferrer" } : {})}
                className="icon-button h-10 w-10 hover:text-accent"
              >
                <Icon className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>
        <BackgroundNote />
      </div>
    </footer>
  );
}
