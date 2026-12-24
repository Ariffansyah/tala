import Link from "next/link";
import { DisplayToggles } from "./DisplayToggles";

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="flex min-h-14 items-center gap-x-5 border-b border-line px-4 sm:px-8">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center text-lg font-semibold tracking-tight"
      >
        Tala
      </Link>
      {children}
      <div className="ml-auto hidden sm:block">
        <DisplayToggles />
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line px-4 py-5 text-sm text-muted sm:px-8">
      <p>Tala measures how loud a room is. It never records it. Built for Cosmo Hacks 2026.</p>
      <div className="text-ink sm:hidden">
        <DisplayToggles />
      </div>
    </footer>
  );
}
