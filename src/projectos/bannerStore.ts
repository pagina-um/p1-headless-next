import "server-only";
import { periodKeys, rankProjects, type Days } from "./bannerStats";

// Keep lifetime totals and a short rolling series. No visitor data.
const increment = `
redis.call('HINCRBY',KEYS[1],ARGV[1],1)
redis.call('HINCRBY',KEYS[2],ARGV[1],1)
redis.call('EXPIRE',KEYS[2],2764800)
return 1
`;

async function command(path: string, body: unknown): Promise<unknown> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw Error("Statistics unavailable");
  const response = await fetch(url.replace(/\/+$/, "") + path, {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error("Statistics unavailable");
  return response.json();
}

export async function recordBannerClick(slug: string, now = new Date()) {
  const reply = (await command("", [
    "EVAL",
    increment,
    2,
    ...periodKeys(0, now),
    ...periodKeys(1, now),
    slug,
  ])) as { result?: unknown; error?: unknown };
  if (reply?.error || Number(reply?.result) !== 1)
    throw Error("Failed to count click");
}

export async function readBannerStats(days: Days, now = new Date()) {
  const keys = periodKeys(days, now);
  const replies = await command(
    "/pipeline",
    keys.map((key) => ["HGETALL", key])
  );
  if (!Array.isArray(replies) || replies.length !== keys.length)
    throw Error("Incomplete statistics");
  return rankProjects(
    replies.map((reply) => {
      if (!reply || reply.error || !("result" in reply))
        throw Error("Invalid statistics");
      return reply.result;
    })
  );
}
