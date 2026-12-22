import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { profile } from "@/content/data";
import { BackgroundFx } from "@/components/BackgroundFx";
import { Spotlight } from "@/components/Spotlight";
import { THEME_COLOR, themeScript } from "@/components/theme";

export const metadata: Metadata = {
  title: `${profile.name} — ${profile.tagline}`,
  description: profile.blurb,
  openGraph: {
    title: `${profile.name} — ${profile.tagline}`,
    description: profile.blurb,
    type: "website",
  },
  robots: { index: true, follow: true },
};

// Dark is the default theme, so the browser's own UI starts dark too.
export const viewport: Viewport = {
  themeColor: THEME_COLOR.dark,
  colorScheme: "dark light",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <a href="#content" className="skip-link">
          Skip to content
        </a>
        <BackgroundFx />
        <Spotlight />
        {children}
        {/* Cloudflare Web Analytics */}
        <Script
          strategy="afterInteractive"
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon='{"token": "36ff976487d64a00814bc8779b475a9a"}'
        />
      </body>
    </html>
  );
}
