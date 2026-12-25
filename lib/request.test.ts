import assert from "node:assert/strict";
import { test } from "node:test";
import { limiter, readJson } from "./request.ts";

const from = (headers: Record<string, string>) => new Request("http://tala.test", { headers });
const VERCEL = "x-vercel-forwarded-for";
const CLOUDFLARE = "cf-connecting-ip";

test("each network has its own count, and it starts again after ten minutes", () => {
  const over = limiter(2);
  const first = from({ [VERCEL]: "1.1.1.1" });
  assert.deepEqual([1, 2, 3].map((at) => over(first, at)), [false, false, true]);
  assert.equal(over(from({ [VERCEL]: "2.2.2.2" }), 4), false);
  assert.equal(over(from({ [CLOUDFLARE]: "3.3.3.3" }), 4), false);
  assert.equal(over(first, 11 * 60_000), false);
});

test("a caller who adds the header of the other proxy does not get a new count", () => {
  const over = limiter(2);
  const fakes = Array.from({ length: 5 }, (_, index) =>
    over(from({ [CLOUDFLARE]: "3.3.3.3", [VERCEL]: `9.9.9.${index}` }), 1)
  );
  assert.deepEqual(fakes, [false, false, true, true, true]);
});

test("a body is read as JSON, and refused when it is junk or too long", async () => {
  const send = (body?: string) => readJson(new Request("http://tala.test", { method: "POST", body }));
  assert.deepEqual(await send('{"name":"図書館 📚"}'), { name: "図書館 📚" });
  assert.equal(await send("{"), null);
  assert.equal(await send(), null);
  assert.equal(await send(JSON.stringify("x".repeat(40_000))), null);
});
