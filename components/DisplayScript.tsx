"use client";

import { useLayoutEffect } from "react";
import { applyDisplay } from "@/lib/theme";

export function DisplayScript() {
  // Inline scripts do not run when React builds the page in the browser, as it does for a missing room.
  useLayoutEffect(applyDisplay, []);
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: `(${applyDisplay})()` }}
    />
  );
}
