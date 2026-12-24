import Link from "next/link";
import { DisplayToggles } from "./DisplayToggles";
import { LogoMark } from "./Logo";

export function SiteHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="brand flex min-h-14 items-center gap-x-5 border-b border-line px-4 sm:px-8">
      <Link
        href="/"
        className={`title inline-flex min-h-11 items-center gap-2 text-2xl ${children ? "max-[24rem]:-mr-4 max-[24rem]:min-w-11" : ""}`}
      >
        <LogoMark />
        <span className={children ? "max-[24rem]:sr-only" : ""}>Tala</span>
      </Link>
      {children}
      <div className={`ml-auto flex items-center gap-5 text-sm ${children ? "max-sm:hidden" : ""}`}>
        <Link href="/guide" className="link inline-flex min-h-11 items-center">
          How to use
        </Link>
        <div className="hidden sm:block">
          <DisplayToggles />
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="brand mt-auto flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-line px-4 py-5 text-sm text-muted sm:px-8">
      <p>Tala measures how loud a room is. It never records it. Built for Cosmo Hacks 2026.</p>
      <div className="flex flex-wrap items-center gap-x-5 text-ink">
        <Link href="/guide" className="link inline-flex min-h-11 items-center">
          How to use
        </Link>
        <div className="sm:hidden">
          <DisplayToggles />
        </div>
      </div>
    </footer>
  );
}
