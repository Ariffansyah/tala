import Link from "next/link";
import { Lead } from "./Lead";
import { BackLink, Page } from "./Shell";

export function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Page back={<BackLink href="/" to="Home" />}>
      <Lead as="h1" title={title} className="sm:text-3xl">
        {children}
      </Lead>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link href="/" className="btn btn-big btn-primary">
          Go to the start page
        </Link>
        <Link href="/sample" className="btn btn-big">
          See a sample room
        </Link>
      </div>
    </Page>
  );
}

export const RoomsOffline = () => (
  <Notice title="Shared rooms are not connected.">
    This server cannot reach its room database, so devices cannot meet here. If you run it, check
    the three Supabase keys, and restore the project if it was paused.
  </Notice>
);
