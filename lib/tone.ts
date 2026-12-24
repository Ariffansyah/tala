import type { RoomState } from "./classifier";

export const TONE: Record<RoomState, string> = {
  Quiet: "brand",
  Murmur: "tone-murmur",
  Loud: "tone-loud",
};

export const MOOD: Record<RoomState, string> = {
  Quiet: "mood mood-quiet",
  Murmur: "mood mood-murmur",
  Loud: "mood mood-loud",
};

export const FILL: Record<RoomState, string> = {
  Quiet: "bg-quiet",
  Murmur: "bg-murmur",
  Loud: "bg-loud",
};
