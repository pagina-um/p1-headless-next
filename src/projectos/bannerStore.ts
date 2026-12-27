import "server-only";
import { editionDb } from "@/services/edition-db";
import { lisbonDay, shiftDay } from "@/revistas/analytics-core";
import { periodKeys, rankProjects, type BannerEvent, type Days } from "./bannerStats";

const schema = {
  sql: `CREATE TABLE IF NOT EXISTS p1_banner_clicks_v1 (
    day TEXT NOT NULL, slug TEXT NOT NULL, clicks INTEGER NOT NULL,
    PRIMARY KEY (day,slug)
  )`,
};

// One atomic increment per accepted click, no visitor record and no impression.
export async function recordBannerEvent(event: BannerEvent, now = new Date()) {
  if (process.env.VERCEL_ENV !== "production") return;
  const [, rows] = await editionDb(schema, {
    sql: `INSERT INTO p1_banner_clicks_v1 (day,slug,clicks) VALUES (?,?,1)
          ON CONFLICT(day,slug) DO UPDATE SET clicks=clicks+1 RETURNING slug`,
    args: [lisbonDay(now), event.slug],
  });
  if (rows[0]?.[0] !== event.slug) throw Error("Unconfirmed click");
}

async function archive(days: Days, now: Date) {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw Error("Archive unavailable");
  const keys = periodKeys(days, now);
  const response = await fetch(url.replace(/\/+$/, "") + "/pipeline", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4000),
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(keys.map(key => ["HGETALL", key])),
  });
  if (!response.ok) throw Error("Archive unavailable");
  const replies = await response.json();
  if (!Array.isArray(replies) || replies.length !== keys.length) throw Error("Incomplete statistics");
  return replies.map(reply => {
    if (!reply || reply.error || !("result" in reply)) throw Error("Invalid statistics");
    return reply.result;
  });
}

export async function readBannerStats(days: Days, now = new Date()) {
  if (process.env.VERCEL_ENV !== "production") throw Error("Production only");
  const end = lisbonDay(now);
  const start = days ? shiftDay(end, 1 - days) : "0000-01-01";
  const [[, rows], previous] = await Promise.all([
    editionDb(schema, {
      sql: `SELECT slug, CAST(sum(clicks) AS TEXT) FROM p1_banner_clicks_v1
            WHERE day BETWEEN ? AND ? GROUP BY slug`,
      args: [start, end],
    }),
    archive(days, now).catch(() => null),
  ]);
  return { ...rankProjects([...(previous ?? []), Object.fromEntries(rows)]), partial: !previous };
}
