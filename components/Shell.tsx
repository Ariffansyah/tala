import Link from "next/link";
import type { RoomState } from "@/lib/classifier";
import { DisplayToggles } from "./DisplayToggles";
import { LogoMark } from "./Logo";
import { PaperArt } from "./PaperArt";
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
      className="tag inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md px-3.5 text-base whitespace-nowrap"
    >
      <svg
        viewBox="0 0 12 12"
        aria-hidden="true"
        className="size-3 shrink-0 fill-none stroke-current stroke-[2.25]"
      >
        <path d="M8 1 3 6l5 5" />
      </svg>
      {to ?? "Back"}
    </Link>
  );
}

type PageProps = {
  back?: React.ReactNode;
  code?: string;
  name?: string;
  state?: RoomState;
  className?: string;
  footer?: boolean;
  after?: React.ReactNode;
  children: React.ReactNode;
};

/** A strip of paper art with the header on it, and a white sheet that holds the page. */
export function Page(props: PageProps) {
  const { back, code, name = code, state, className = "", footer = true, after, children } = props;
  return (
    <div className={`page ${className}`}>
      <div className="strip">
        <PaperArt state={state} />
      </div>
      <header className="site-bar">
        {back}
        {name ? (
          <p className="tag min-w-0 leading-tight max-sm:text-sm">
            <LogoMark className="h-5" />
            <span className="line-clamp-2 min-w-0 break-words">{name}</span>
          </p>
        ) : (
          <Link href="/" className="tag title text-xl">
            <LogoMark className="h-5" />
            Tala
          </Link>
        )}
        <SiteNav code={code} />
      </header>
      <main className="page-sheet">{children}</main>
      {footer && <SiteFooter />}
      {after}
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="brand mt-auto flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-6 text-sm text-muted sm:px-10 print:hidden">
      <p className="max-w-[60ch]">
        Tala measures how loud a room is. It never records it. Built for Cosmo Hacks 2026.
      </p>
      <div className="flex flex-wrap items-center gap-x-3.5 text-ink sm:gap-x-5">
        <Link href="/guide" className="link inline-flex min-h-11 items-center">
          How to use
        </Link>
        <DisplayToggles />
      </div>
    </footer>
  );
}
