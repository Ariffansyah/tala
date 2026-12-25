import { MINUTE_MS } from "./clock.ts";

const WINDOW_MS = 10 * MINUTE_MS;
const MAX_CALLERS = 5000;
const MAX_BODY = 32_000;

export function callerOf({ headers }: Request) {
  const vercel = headers.get("x-vercel-forwarded-for");
  const cloudflare = headers.get("cf-connecting-ip");
  // Each proxy overwrites only its own header, so with both one is faked. All of those share a count.
  return vercel && cloudflare ? "both" : (vercel ?? cloudflare ?? "local");
}

/** Counts the requests of each network and says when one goes over `limit` in ten minutes. */
export function limiter(limit: number) {
  const callers = new Map<string, { count: number; resetAt: number }>();
  return (request: Request, now = Date.now()) => {
    const caller = callerOf(request);
    const entry = callers.get(caller);
    if (entry && entry.resetAt > now) {
      entry.count += 1;
      return entry.count > limit;
    }
    callers.delete(caller);
    // The oldest entry comes first, so a flood of new callers cannot fill the memory.
    if (callers.size >= MAX_CALLERS) callers.delete(callers.keys().next().value!);
    callers.set(caller, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  };
}

/** The body as JSON, or null when it is not JSON or longer than any real request. */
export async function readJson(request: Request): Promise<unknown> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    const reader = request.body?.getReader();
    for (let part = await reader?.read(); part?.value; part = await reader?.read()) {
      size += part.value.length;
      if (size > MAX_BODY) {
        void reader?.cancel();
        return null;
      }
      chunks.push(part.value);
    }
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return null;
  }
}
