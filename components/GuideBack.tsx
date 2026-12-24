"use client";

import { BackLink } from "./Shell";

type Entry = { index: number; key: string; url: string | null };

type Navigation = {
  currentEntry: Entry | null;
  entries: () => Entry[];
  traverseTo: (key: string) => unknown;
};

export function GuideBack() {
  return (
    <BackLink
      href="/"
      onClick={(event) => {
        // Jumps between the parts of the guide are history entries too, so skip those.
        const { navigation } = window as { navigation?: Navigation };
        const from = navigation
          ?.entries()
          .slice(0, navigation.currentEntry?.index)
          .findLast(({ url }) => url && new URL(url).pathname !== location.pathname);
        if (!navigation || !from) return;
        event.preventDefault();
        navigation.traverseTo(from.key);
      }}
    />
  );
}
