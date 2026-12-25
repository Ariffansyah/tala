import Link from "next/link";
import { Lead } from "./Lead";
import { BackLink, Page } from "./Shell";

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
    <Page back={<BackLink href={`/room/${code}/desk`} to="Front desk" />} code={code}>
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
          <Lead as="h1" title={`${title}.`}>
            {origin === null
              ? "This is a preview. The codes need an https address, and this address is not one. The README explains how to put Tala online."
              : about}
          </Lead>
        </div>
        {origin && (
          <button
            type="button"
            className="btn btn-big btn-primary"
            onClick={() => window.print()}
          >
            {action}
          </button>
        )}
      </div>
      {children}
    </Page>
  );
}
