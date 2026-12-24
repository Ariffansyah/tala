import { useMemo } from "react";
import { store, useStored } from "./stored";
import { MAX_ENTRIES, parseLog, type Entry } from "./studyLog";

const keyOf = (code: string) => `tala-log-${code}`;

export function useStudyLog(code: string) {
  const stored = useStored(keyOf(code));
  const entries = useMemo(() => parseLog(stored), [stored]);
  return {
    entries,
    add: (entry: Entry) =>
      store(keyOf(code), JSON.stringify([entry, ...entries].slice(0, MAX_ENTRIES))),
    clear: () => store(keyOf(code), null),
  };
}
