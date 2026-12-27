import "server-only";
import { editionDb } from "@/services/edition-db";
import { lisbonDay, decodeStats, WINDOWS, type Source, type Device, type Stats } from "./analytics-core";

type Series = "semanal" | "cultura";
type Fields = Record<string, number>;

// Inventory at cutover. These editions all have a non-empty history.
// Future editions start in Turso and never need a Redis counter.
const lastLegacy = { semanal: 3, cultura: 1 };
export const statsKey = (n: number, series: Series = "semanal") =>
  (series === "cultura" ? "revistas:cultura:audiencia:v1:" : "revistas:audiencia:v1:") + n;

const schema = {
  sql: `CREATE TABLE IF NOT EXISTS p1_magazine_counts_v1 (
    series TEXT NOT NULL, issue TEXT NOT NULL,
    original TEXT NOT NULL, archive TEXT NOT NULL, live TEXT NOT NULL DEFAULT '{}',
    first_ms INTEGER NOT NULL, check_after INTEGER NOT NULL,
    PRIMARY KEY (series, issue)
  )`,
};

function validate(n: number, fields: Fields) {
  const stats = decodeStats(n, fields);
  let previous = 0;
  for (const window of WINDOWS) {
    const current = stats.windows[window];
    if (current < previous || current > stats.total) throw Error("Invalid magazine windows");
    previous = current;
  }
  return stats;
}

async function legacy(n: number, series: Series): Promise<Fields> {
  const url = process.env.KV_REST_API_URL, token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw Error("Magazine archive unavailable");
  const response = await fetch(url.replace(/\/+$/, "") + "/pipeline", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000),
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify([["HGETALL", statsKey(n, series)]]),
  });
  if (!response.ok) throw Error("Magazine archive unavailable");
  const replies = await response.json();
  if (!Array.isArray(replies) || replies.length !== 1 || replies[0]?.error)
    throw Error("Invalid magazine response");
  const raw = replies[0]?.result;
  if (!raw || typeof raw !== "object" || (Array.isArray(raw) && raw.length % 2))
    throw Error("Missing magazine history");
  const entries = Array.isArray(raw)
    ? Array.from({ length: raw.length / 2 }, (_, i) => [raw[2 * i], raw[2 * i + 1]])
    : Object.entries(raw);
  const fields: Fields = Object.create(null);
  for (const [k, v] of entries) {
    if (typeof k !== "string" || k in fields || !/^\d+$/.test(String(v)) || !Number.isSafeInteger(Number(v)))
      throw Error("Invalid magazine field");
    fields[k] = Number(v);
  }
  if (!validate(n, fields).total) throw Error("Missing magazine history");
  return fields;
}

function readRow(n: number, series: Series) {
  return {
    sql: `SELECT archive, live, CAST(check_after AS TEXT) FROM p1_magazine_counts_v1
          WHERE series=? AND issue=?`,
    args: [series, String(n)],
  };
}

async function initialise(n: number, series: Series) {
  const old = n <= lastLegacy[series];
  const fields: Fields = old ? await legacy(n, series) : {};
  const data = JSON.stringify(fields);
  // An old process may still finish a redirect during the switch. Re-read
  // its cumulative hash once after the grace period, never add it twice.
  const [created, rows] = await editionDb({
    sql: `INSERT INTO p1_magazine_counts_v1 (series,issue,original,archive,first_ms,check_after)
          VALUES (?,?,?,?,?,?) ON CONFLICT(series,issue) DO NOTHING RETURNING issue`,
    args: [series, String(n), data, data, String(fields.first ?? 0), String(old ? Date.now() + 60000 : 0)],
  }, readRow(n, series));
  if (!rows[0] || (created.length && rows[0][0] !== data)) throw Error("Magazine copy mismatch");
  if (created.length && old) console.info("Magazine archive copied and verified", series, n);
  return rows[0];
}

// All fields change in the same statement. first_ms is the first historical
// timestamp, or the time of the first accepted write for a new edition.
const increment = `UPDATE p1_magazine_counts_v1 SET
  first_ms = CASE WHEN first_ms=0 THEN stamp ELSE first_ms END,
  live = json_set(live,
    '$.last', max(stamp, coalesce(json_extract(live,'$.last'),0)),
    '$.total', coalesce(json_extract(live,'$.total'),0)+1,
    dayPath, coalesce(json_extract(live,dayPath),0)+1,
    sourcePath, coalesce(json_extract(live,sourcePath),0)+1,
    devicePath, coalesce(json_extract(live,devicePath),0)+1,
    '$.window:24h', coalesce(json_extract(live,'$.window:24h'),0)+(first_ms=0 OR stamp-first_ms<86400000),
    '$.window:48h', coalesce(json_extract(live,'$.window:48h'),0)+(first_ms=0 OR stamp-first_ms<172800000),
    '$.window:7d', coalesce(json_extract(live,'$.window:7d'),0)+(first_ms=0 OR stamp-first_ms<604800000),
    '$.window:30d', coalesce(json_extract(live,'$.window:30d'),0)+(first_ms=0 OR stamp-first_ms<2592000000),
    '$.first', CASE WHEN first_ms=0 THEN stamp ELSE first_ms END)
  FROM (SELECT CAST(? AS INTEGER) AS stamp, ? AS dayPath, ? AS sourcePath, ? AS devicePath)
  WHERE series=? AND issue=? RETURNING issue`;

export async function recordOpening(n: number, source: Source, device: Device, now = new Date(), series: Series = "semanal") {
  if (process.env.VERCEL_ENV !== "production") return;
  const update = {
    sql: increment,
    args: [String(now.getTime()), "$.day:" + lisbonDay(now), "$.source:" + source, "$.device:" + device, series, String(n)],
  };
  const [, rows] = await editionDb(schema, update);
  if (rows[0]?.[0] === String(n)) return;
  // Retry only a positively confirmed missing row, never an ambiguous write.
  if (rows.length) throw Error("Unexpected magazine write");
  await initialise(n, series);
  const [saved] = await editionDb(update);
  if (saved[0]?.[0] !== String(n)) throw Error("Unconfirmed magazine write");
}

async function reconcile(n: number, series: Series, row: string[]) {
  const before: Fields = JSON.parse(row[0]);
  const after = await legacy(n, series);
  if (before.first !== after.first || Object.keys(before).some(k => !(after[k] >= before[k])))
    throw Error("Regressing magazine history");
  const data = JSON.stringify(after);
  const [updated, rows] = await editionDb({
    sql: `UPDATE p1_magazine_counts_v1 SET archive=?, check_after=0
          WHERE series=? AND issue=? AND check_after=? RETURNING issue`,
    args: [data, series, String(n), row[2]],
  }, readRow(n, series));
  if (!rows[0] || (updated.length && rows[0][0] !== data)) throw Error("Magazine reconciliation mismatch");
  if (updated.length) console.info("Magazine archive reconciled", series, n);
  return rows[0];
}

function combine(n: number, row: string[]) {
  const fields: Fields = JSON.parse(row[0]);
  const live: Fields = JSON.parse(row[1]);
  if (live.first && fields.first && live.first !== fields.first) throw Error("Magazine time mismatch");
  for (const [key, count] of Object.entries(live)) {
    if (key === "first" || key === "last") fields[key] = Math.max(fields[key] ?? 0, count);
    else fields[key] = (fields[key] ?? 0) + count;
  }
  return validate(n, fields);
}

export async function readStatistics(numbers: number[], series: Series = "semanal"): Promise<Stats[]> {
  if (process.env.VERCEL_ENV !== "production") throw Error("Production only");
  const result: Stats[] = [];
  for (let i = 0; i < numbers.length; i += 25) {
    const group = numbers.slice(i, i + 25);
    const [, ...rows] = await editionDb(schema, ...group.map(n => readRow(n, series)));
    const stats = await Promise.all(group.map(async (n, j) => {
      let row = rows[j][0] ?? await initialise(n, series);
      if (Number(row[2]) > 0 && Date.now() >= Number(row[2])) {
        try {
          row = await reconcile(n, series, row);
        } catch {
          console.warn("Magazine archive verification pending", series, n);
        }
      }
      return combine(n, row);
    }));
    result.push(...stats);
  }
  return result;
}
