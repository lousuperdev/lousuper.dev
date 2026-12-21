import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { CommandPalette } from "@/components/CommandPalette";
import { AppDrawer } from "@/components/AppDrawer";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { JarIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const jetbrainsMono = JetBrains_Mono({ variable: "--font-jetbrains-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "lousuper.dev — the toolbox for people who build",
  description:
    "A huge, free toolbox for developers, IT admins, DevOps, web, data, QA, and security work. Every tool runs in your browser.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen font-sans text-zinc-100 antialiased">
        <header className="sticky top-0 z-40 border-b border-line bg-abyss/85 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
            <Link href="/" className="flex items-baseline gap-2 whitespace-nowrap" aria-label="lousuper.dev home">
              <Logo />
            </Link>
            <nav className="ml-2 hidden items-center gap-4 font-display text-sm text-zinc-400 md:flex" aria-label="Main">
              <Link href="/workshops" className="transition hover:text-cyan-300">Workshops</Link>
              <Link href="/catalog" className="transition hover:text-cyan-300">Catalog</Link>
              <Link href="/stacks" className="transition hover:text-cyan-300">Stacks</Link>
              <Link href="/kits" className="transition hover:text-cyan-300">Kits</Link>
              <Link href="/request" className="transition hover:text-cyan-300">Request a tool</Link>
            </nav>
            <div className="ml-auto flex items-center gap-2">
              <AppDrawer />
              {/* Mobile nav: the desktop nav is hidden below md, so phones get
                  a 44px menu button with the same five destinations. A plain
                  <details> keeps it working without client JS. */}
              <details className="relative md:hidden">
                <summary
                  aria-label="Open navigation menu"
                  className="flex min-h-11 cursor-pointer list-none items-center justify-center rounded-lg border border-line bg-field px-3.5 font-display text-sm text-zinc-200 transition hover:bg-pane2 [&::-webkit-details-marker]:hidden"
                >
                  Menu
                </summary>
                <nav
                  aria-label="Mobile"
                  className="absolute right-0 top-12 z-50 w-56 rounded-xl border border-line bg-pane p-2 shadow-2xl"
                >
                  {[
                    ["/workshops", "Workshops"],
                    ["/catalog", "Catalog"],
                    ["/stacks", "Stacks"],
                    ["/kits", "Kits"],
                    ["/request", "Request a tool"],
                  ].map(([href, label]) => (
                    <Link
                      key={href}
                      href={href}
                      className="block rounded-lg px-3 py-3 font-display text-sm text-zinc-200 transition hover:bg-pane2 hover:text-cyan-200"
                    >
                      {label}
                    </Link>
                  ))}
                </nav>
              </details>
              <CommandPalette />
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">{children}</main>
        <footer className="border-t border-line py-8">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <NewsletterSignup compact />
          </div>
          <div className="mx-auto mt-6 flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 font-display text-xs text-zinc-500 sm:px-6">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <Logo size="sm" />
              <span>— tools for developers, IT admins, and everyone who builds.</span>
            </p>
            <nav className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Footer">
              <Link href="/workshops" className="inline-block py-2 transition hover:text-cyan-300">Workshops</Link>
              <Link href="/catalog" className="inline-block py-2 transition hover:text-cyan-300">Catalog</Link>
              <Link href="/feedback" className="inline-block py-2 transition hover:text-cyan-300">Report a bug · Share an idea</Link>
              <Link href="/hire" className="inline-block py-2 transition hover:text-cyan-300">Work with me</Link>
              <Link href="/tip" className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 font-semibold text-amber-300 transition hover:bg-amber-400/20">
                <JarIcon className="h-3.5 w-3.5" />
                Tip jar
              </Link>
              <Link href="/terms" className="inline-block py-2 transition hover:text-cyan-300">Terms</Link>
              <Link href="/privacy" className="inline-block py-2 transition hover:text-cyan-300">Privacy</Link>
              <Link href="/acceptable-use" className="inline-block py-2 transition hover:text-cyan-300">Acceptable Use</Link>
              <Link href="/licenses" className="inline-block py-2 transition hover:text-cyan-300">Open-Source Licenses</Link>
            </nav>
            <nav className="flex flex-wrap gap-x-4 gap-y-1" aria-label="About this site">
              <Link href="/about" className="inline-block py-2 transition hover:text-cyan-300">About</Link>
              <Link href="/changelog" className="inline-block py-2 transition hover:text-cyan-300">Changelog</Link>
              <Link href="/roadmap" className="inline-block py-2 transition hover:text-cyan-300">Roadmap</Link>
              <Link href="/contact" className="inline-block py-2 transition hover:text-cyan-300">Contact</Link>
              <Link href="/security" className="inline-block py-2 transition hover:text-cyan-300">Security</Link>
              <Link href="/press" className="inline-block py-2 transition hover:text-cyan-300">Press</Link>
              <Link href="/status" className="inline-block py-2 transition hover:text-cyan-300">Status</Link>
              <Link href="/api-docs" className="inline-block py-2 transition hover:text-cyan-300">API docs</Link>
              <Link href="/dispatch" className="inline-block py-2 transition hover:text-cyan-300">The Dispatch</Link>
            </nav>
            <p>Tools run locally in your browser by default — the few that talk to a server say so on their page.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
