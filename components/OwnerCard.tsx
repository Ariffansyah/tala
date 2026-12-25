"use client";

import { useState } from "react";
import { copyOwnerLink, markLinkSaved, ownerLink, useUnsavedLink } from "@/lib/owner";

/** Asks a room's owner to keep the owner link, until they say they have it. */
export function OwnerCard({ code, children }: { code: string; children?: React.ReactNode }) {
  const unsaved = useUnsavedLink(code);
  const [copied, setCopied] = useState<boolean | null>(null);
  if (!unsaved) return null;

  return (
    <section aria-labelledby="owner-title" className="rounded-md bg-surface p-4 sm:p-5">
      <h2 id="owner-title" className="title text-xl leading-tight">
        You own this room
      </h2>
      <p className="mt-1 max-w-prose text-muted" aria-live="polite">
        {copied === null
          ? "Tala has no accounts, so this browser is your key to editing it. Keep the owner link: it lets you in from another browser, or if this one’s data is cleared."
          : copied
            ? "Copied. Paste it somewhere private, such as a note to yourself. To run the room from another browser, open the link there."
            : "The browser blocked copying. Select the link below, copy it, and keep it somewhere private."}
      </p>
      {copied === false && (
        <input
          readOnly
          value={ownerLink(code)}
          aria-label="Owner link"
          onFocus={(event) => event.target.select()}
          className="field mt-3 w-full"
        />
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {copied === null ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void copyOwnerLink(code).then(setCopied)}
          >
            Copy owner link
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={() => markLinkSaved(code)}>
            I saved it
          </button>
        )}
        {children}
      </div>
    </section>
  );
}
