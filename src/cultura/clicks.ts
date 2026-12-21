import "server-only";
import { Redis } from "@upstash/redis";

// The tally belongs to the homepage placement, not to a grid item or image.
const key = "p1-home-cultura-clicks-v1";

function store() {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Cultura counter not configured");
  return new Redis({
    url,
    token,
    cache: "no-store",
    retry: false,
    signal: AbortSignal.timeout(3000),
  });
}

export async function readCulturaClicks() {
  const value = await store().get<number>(key);
  if (value === null) return 0;
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error("Invalid Cultura counter");
  return value;
}

export async function recordCulturaClick() {
  await store().incr(key);
}
