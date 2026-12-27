import { fields } from "@/services/edition-store";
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
  const rows = await fields(periodKeys(days, now));
  if (!days && !rows[0]?.length) throw Error("Missing banner history");
  return rows.map(pairs => Object.fromEntries(pairs));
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
