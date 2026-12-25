"use client";

import { setDark, setStill, useDark, useStill } from "@/lib/theme";

export function DisplayToggles() {
  const dark = useDark();
  const still = useStill();
  return (
    <div className="flex items-center gap-3.5 text-sm sm:gap-5">
      <button type="button" className="link min-h-11" onClick={() => setStill(!still)}>
        {still ? "Resume motion" : "Pause motion"}
      </button>
      <button type="button" className="link min-h-11" onClick={() => setDark(!dark)}>
        {dark ? "Light paper" : "Dark paper"}
      </button>
    </div>
  );
}
