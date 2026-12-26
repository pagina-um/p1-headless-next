import { Redis } from "@upstash/redis";
import type { Desk, Card } from "./model";

function db() {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Missing editorial storage");
  return new Redis({ url, token });
}
const key = "memoria:desk:v1";
export async function readDesk(): Promise<Desk> {
  return (await db().get<Desk>(key)) ?? { version: "", draft: [], live: null, history: [] };
}
export async function save(version: string, cards: Card[], publish: boolean, archive?: Desk["archive"]) {
  const old = await readDesk();
  if (old.version !== version) return null;
  const next: Desk = {
    version: crypto.randomUUID(), draft: archive ? old.draft : cards, archive: archive ?? old.archive,
    live: publish ? { date: new Date().toISOString(), cards } : old.live,
    history: publish && old.live ? [old.live, ...old.history].slice(0, 8) : old.history,
  };
  const ok = await db().eval(
    "local d=redis.call('GET',KEYS[1]); if (d and cjson.decode(d).version or '') ~= ARGV[1] then return 0 end; redis.call('SET',KEYS[1],ARGV[2]); return 1",
    [key], [version, JSON.stringify(next)]
  );
  return ok ? next : null;
}
