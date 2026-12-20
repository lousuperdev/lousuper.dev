import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import { CommandPalette } from "@/components/CommandPalette";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "lousuper.dev — the toolbox for people who build",
  description:
    "A huge, free toolbox for developers, IT admins, DevOps, web, data, QA, and security work. Every tool runs in your browser.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} dark`}>
      <body className="min-h-screen bg-zinc-950 font-sans text-zinc-100 antialiased">
        <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="text-xl font-black tracking-tight text-white">
                lousuper<span className="text-cyan-400">.dev</span>
              </span>
            </Link>
            <nav className="ml-2 hidden items-center gap-4 text-sm text-zinc-400 md:flex" aria-label="Main">
              <Link href="/#workshops" className="transition hover:text-zinc-100">Workshops</Link>
              <Link href="/#all-tools" className="transition hover:text-zinc-100">All tools</Link>
              <Link href="/request" className="transition hover:text-zinc-100">Request a tool</Link>
            </nav>
            <div className="ml-auto">
              <CommandPalette />
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
        <footer className="border-t border-zinc-800/80 py-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-xs text-zinc-500 sm:px-6">
            <p>lousuper.dev — tools for developers, IT admins, and everyone who builds.</p>
            <p>Tools run locally in your browser. Your data never leaves your machine.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
