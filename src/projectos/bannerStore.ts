import "server-only";
import { KVWriteError } from "@/services/kv-write";
import {
  eventKeys,
  periodKeys,
  rankProjects,
  type BannerEvent,
  type Days,
  type Order,
} from "./bannerStats";

// The first event (including a fast click) establishes one appearance.
// Keep a short-lived anonymous receipt to handle reordered events and
// attribute clicks after Lisbon midnight to the original impression day.
// The existing click counters always retain their own event date.
const increment = `
local slug=ARGV[1]
local kind=ARGV[2]
local function add(day,field)
  redis.call('HINCRBY',KEYS[1],field,1)
  redis.call('HINCRBY',day,field,1)
  redis.call('EXPIRE',day,2764800)
end
if kind=='legacy' or kind=='click' then
  add(KEYS[2],slug)
end
if kind~='legacy' then
  local day=redis.call('GET',KEYS[4])
  if not day then
    day=KEYS[2]
    redis.call('SET',KEYS[4],day,'EX',79200)
    add(day,'view:'..slug)
  end
  if kind=='click' then
    if day==KEYS[3] then add(KEYS[3],'click:'..slug)
    else add(KEYS[2],'click:'..slug) end
  end
end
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
  if (path === "") {
    const reply = await response.json().catch(() => null);
    if (!response.ok || reply?.error || Number(reply?.result) !== 1)
      throw new KVWriteError(reply?.error, response.status);
    return reply;
  }
  if (!response.ok) throw Error("Statistics unavailable");
  return response.json();
}

export async function recordBannerEvent(event: BannerEvent, now = new Date()) {
  const keys = eventKeys(event, now);
  await command("", [
    "EVAL",
    increment,
    keys.length,
    ...keys,
    event.slug,
    event.kind,
  ]);
}

export async function readBannerStats(
  days: Days,
  now = new Date(),
  order: Order = "total"
) {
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
    }),
    order
  );
}
