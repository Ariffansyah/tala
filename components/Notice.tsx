import Link from "next/link";
import { SiteFooter, SiteHeader } from "./Shell";

export function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="px-4 py-16 sm:px-8 sm:py-24">
        <h1 className="max-w-2xl text-4xl font-medium tracking-tight sm:text-5xl">{title}</h1>
        <p className="mt-5 max-w-prose text-lg text-muted">{children}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/" className="btn btn-primary">
            Go to the start page
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export const RoomsOffline = () => (
  <Notice title="Shared rooms are not connected">
    This server cannot reach its room database, so devices cannot meet here. If you run it, check
    the three Supabase keys, and restore the project if it was paused.
  </Notice>
);
