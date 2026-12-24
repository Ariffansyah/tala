import Link from "next/link";
import { BackLink, SiteFooter, SiteHeader } from "./Shell";

const PRINTS = [
  ["signs", "Signs"],
  ["brochure", "Brochure"],
] as const;

type Props = {
  code: string;
  print: (typeof PRINTS)[number][0];
  origin: string | null;
  title: string;
  about: string;
  action: string;
  children: React.ReactNode;
};

export function PrintPage({ code, print, origin, title, about, action, children }: Props) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader
        back={<BackLink href={`/room/${code}/desk`} to="Front desk" />}
        code={code}
      />
      <main className="px-4 pt-6 pb-20 sm:px-8 sm:pt-8 print:p-0">
        <nav aria-label="What to print" className="segments mb-6 print:hidden">
          {PRINTS.map(([name, label]) => (
            <Link
              key={name}
              href={`/room/${code}/${name}`}
              aria-current={name === print ? "page" : undefined}
              replace
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 print:hidden">
          <div>
            <h1 className="text-3xl leading-none title sm:text-5xl">
              {title}
            </h1>
            <p className="mt-3 max-w-prose text-muted">
              {origin === null
                ? "This is a preview. The codes need an https address, and this address is not one. The README explains how to put Tala online."
                : about}
            </p>
          </div>
          {origin && (
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              {action}
            </button>
          )}
        </div>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
