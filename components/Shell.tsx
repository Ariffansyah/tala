import Link from "next/link";
import { DisplayToggles } from "./DisplayToggles";
import { LogoMark } from "./Logo";
import { SiteNav } from "./SiteNav";

type BackProps = {
  href: string;
  to?: string;
  onClick?: (event: React.MouseEvent) => void;
};

export function BackLink({ href, to, onClick }: BackProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label={to && `Back to ${to}`}
      className="back-link"
    >
      <svg
        viewBox="0 0 12 12"
        aria-hidden="true"
        className="size-3 fill-none stroke-mark stroke-[1.75]"
      >
        <path d="M8 1 3 6l5 5" />
      </svg>
      {to ?? "Back"}
    </Link>
  );
}

export function SiteHeader({ back, code }: { back?: React.ReactNode; code?: string }) {
  return (
    <header className="site-bar brand flex min-h-14 items-center gap-x-3 border-b border-line px-4 text-[0.9375rem] sm:gap-x-5 sm:px-8">
      {back}
      {code ? (
        <p className="title flex min-w-0 items-center gap-2 py-2 text-xl leading-tight max-[24rem]:text-base">
          <LogoMark className="h-5" />
          <span className="min-w-0 wrap-anywhere">{code}</span>
        </p>
      ) : (
        <Link href="/" className="title inline-flex min-h-11 items-center gap-2 text-2xl">
          <LogoMark />
          Tala
        </Link>
      )}
      <SiteNav code={code} />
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
        <DisplayToggles />
      </div>
    </footer>
  );
}
