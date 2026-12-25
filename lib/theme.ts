import { useSyncExternalStore } from "react";
import { store as keep } from "./stored.ts";

const TONES = [
  "paper",
  "surface",
  "raised",
  "line",
  "edge",
  "ink",
  "muted",
  "quiet",
  "murmur",
  "loud",
  "floor-silent",
  "floor-quiet",
  "floor-group",
] as const;

export type Palette = Record<(typeof TONES)[number], string>;

const subscribe = (notify: () => void) => {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme", "data-motion"] });
  return () => observer.disconnect();
};

// The first page load runs this from its source text, so it cannot use anything outside itself.
export function applyDisplay() {
  const { dataset } = document.documentElement;
  const saved = (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const prefers = (query: string) => matchMedia(query).matches;
  dataset.theme =
    saved("tala-theme") || (prefers("(prefers-color-scheme: dark)") ? "dark" : "light");
  dataset.motion =
    saved("tala-motion") || (prefers("(prefers-reduced-motion: reduce)") ? "still" : "moving");
}

const isDark = () => document.documentElement.dataset.theme === "dark";
export const isStill = () => document.documentElement.dataset.motion === "still";

export const useDark = () => useSyncExternalStore(subscribe, isDark, () => false);
export const useStill = () => useSyncExternalStore(subscribe, isStill, () => false);

function store(name: "theme" | "motion", value: string) {
  document.documentElement.dataset[name] = value;
  keep(`tala-${name}`, value);
}

export const setDark = (dark: boolean) => store("theme", dark ? "dark" : "light");
export const setStill = (still: boolean) => store("motion", still ? "still" : "moving");

const palettes = new Map<boolean, Palette>();

export function readPalette(): Palette {
  const dark = isDark();
  const known = palettes.get(dark);
  if (known) return known;
  const style = getComputedStyle(document.documentElement);
  const palette = Object.fromEntries(
    TONES.map((tone) => [tone, style.getPropertyValue(`--${tone}`).trim()])
  ) as Palette;
  palettes.set(dark, palette);
  return palette;
}

// The CSS build shortens colours such as #ffffff to #fff.
const channels = (hex: string) => {
  const full = hex.length === 4 ? hex.replace(/[^#]/g, "$&$&") : hex;
  return [1, 3, 5].map((start) => parseInt(full.slice(start, start + 2), 16));
};

export function mix(from: string, to: string, amount: number) {
  const target = channels(to);
  const blended = channels(from).map((value, index) =>
    Math.round(value + (target[index] - value) * amount)
  );
  return `#${blended.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}
