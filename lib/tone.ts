import type { RoomState } from "./classifier";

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
