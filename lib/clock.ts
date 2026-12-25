export const MINUTE_MS = 60_000;

export const clockTime = (at: number) => new Date(at).toTimeString().slice(0, 5);

export const hourLabel = (hour: number) => `${String(hour % 24).padStart(2, "0")}:00`;

export function countdown(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export const minutesText = (minutes: number) =>
  `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;

export function lengthText(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const left = minutes % 60;
  return hours === 0 ? `${left} min` : left === 0 ? `${hours} h` : `${hours} h ${left} min`;
}
