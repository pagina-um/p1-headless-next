/** Server-only ingestion and reporting for the private live audience panel. */
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { AudienciasLiveReport, AudienciasLiveWindow } from "@/types/audiencias-live";

const MINUTE = 60_000;
const DAY = 86_400_000;
const RAW_RETENTION = 7 * DAY;
export const LIVE_BODY_LIMIT = 2 * 1024 * 1024;
const schemas = new Map<string, Promise<void>>();
type Value = string | number | null;
type Statement = { sql: string; args?: Value[] };
type Row = Value[];
export interface LiveEvent {
  key: string;
  timestamp: number;
  path: string;
  referrer: string;
  bytes: number;
}

function endpoint() {
  const url = new URL((process.env.MYSQL_TURSO_DATABASE_URL || "").trim().replace(/^libsql:/, "https:"));
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error("Invalid live storage configuration");
  return url.href.replace(/\/+$/, "") + "/v2/pipeline";
}

export function liveTablePrefix() {
  const namespace = process.env.AUDIENCIAS_LIVE_NAMESPACE || "";
  if (!/^[a-zA-Z0-9_-]{1,60}$/.test(namespace)) throw new Error("Invalid live namespace");
  return `p1_audience_live_v1_${process.env.VERCEL_ENV === "production" ? "prod" : "test"}_${namespace}`;
}
function tables() {
  const prefix = liveTablePrefix();
  return { events: `"${prefix}_events"`, minutes: `"${prefix}_minutes"`, state: `"${prefix}_state"` };
}

export function liveConfigured() {
  try {
    endpoint();
    liveTablePrefix();
    return process.env.AUDIENCIAS_LIVE_ENABLED === "true" &&
      !!process.env.MYSQL_TURSO_AUTH_TOKEN?.trim() &&
      /^[a-zA-Z0-9_]{5,100}$/.test(process.env.VERCEL_ANALYTICS_PROJECT_ID || "") &&
      /^[a-zA-Z0-9_]{5,100}$/.test(process.env.VERCEL_ANALYTICS_TEAM_ID || "") &&
      /^[a-f0-9]{64}$/.test(process.env.AUDIENCIAS_DRAIN_SECRET || "");
  } catch { return false; }
}

export function validDrainSignature(body: Uint8Array, signature: string | null) {
  const secret = process.env.AUDIENCIAS_DRAIN_SECRET || "";
  if (!/^[a-f0-9]{64}$/.test(secret) || !signature || !/^[a-fA-F0-9]{40}$/.test(signature)) return false;
  const expected = createHmac("sha1", secret).update(body).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (record(value)) return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + canonical(value[key])).join(",") + "}";
  return JSON.stringify(value);
}

function publicPath(value: unknown) {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return null;
  try {
    const url = new URL(value, "https://paginaum.pt");
    if (url.origin !== "https://paginaum.pt") return null;
    const path = url.pathname.replace(/\/+$/, "") || "/";
    // Staff use of the panel itself must not inflate its live audience.
    let decoded: string;
    try { decoded = decodeURIComponent(path); } catch { return null; }
    if (/^\/(?:audiencia(?:s)?|admin(?:-[^/]*)?|api|_next|wp-admin)(?:\/|$)/i.test(decoded)) return null;
    return path;
  } catch { return null; }
}

function referrerHost(value: unknown) {
  if (typeof value !== "string" || !value || value.length > 4096) return "";
  try {
    const url = new URL(value.includes("://") ? value : "https://" + value);
    if (!["http:", "https:"].includes(url.protocol)) return "";
    return url.hostname.toLowerCase().replace(/^www\./, "");
  } catch { return ""; }
}

/** Official JSON batches have no unique event ID. A canonical fingerprint makes
 * retries idempotent while retaining millisecond/device differences. Only the
 * digest and the minimal projection are saved; never raw device/session/IP data.
 */
export function parseLiveBatch(value: unknown, now = Date.now()): LiveEvent[] {
  if (!Array.isArray(value) || value.length > 10_000) throw new Error("Invalid analytics batch");
  const events: LiveEvent[] = [];
  for (const event of value) {
    if (!record(event)) throw new Error("Invalid analytics event");
    if (!["vercel.analytics.v1", "vercel.analytics.v2"].includes(String(event.schema)) || event.eventType !== "pageview") continue;
    if (event.projectId !== process.env.VERCEL_ANALYTICS_PROJECT_ID || event.ownerId !== process.env.VERCEL_ANALYTICS_TEAM_ID || event.vercelEnvironment !== "production") continue;
    try {
      const origin = new URL(String(event.origin));
      if (origin.protocol !== "https:" || !["paginaum.pt", "www.paginaum.pt"].includes(origin.hostname) || origin.port || origin.username || origin.password) continue;
    } catch { continue; }
    const timestamp = event.timestamp;
    if (typeof timestamp !== "number" || !Number.isSafeInteger(timestamp) || timestamp <= now - RAW_RETENTION || timestamp > now + MINUTE) continue;
    const path = publicPath(event.path);
    if (!path) continue;
    events.push({
      key: createHash("sha256").update(canonical(event)).digest("hex"),
      timestamp, path, referrer: referrerHost(event.referrer),
      bytes: Buffer.byteLength(JSON.stringify(event), "utf8"),
    });
  }
  return events;
}

function wire(value: Value) {
  if (value === null) return { type: "null" };
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new Error("Invalid live SQL value");
    return { type: "integer", value: String(value) };
  }
  return { type: "text", value };
}
function fromWire(value: unknown): Value {
  if (!record(value)) throw new Error("Invalid live storage response");
  if (value.type === "null") return null;
  if (value.type === "text" && typeof value.value === "string") return value.value;
  if (value.type === "integer" && (typeof value.value === "string" || typeof value.value === "number") && Number.isSafeInteger(Number(value.value))) return Number(value.value);
  throw new Error("Invalid live storage response");
}

async function pipeline(statements: Statement[]): Promise<Row[][]> {
  if (!liveConfigured()) throw new Error("Live audience not configured");
  const response = await fetch(endpoint(), {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
    headers: { Authorization: "Bearer " + process.env.MYSQL_TURSO_AUTH_TOKEN!.trim(), "Content-Type": "application/json" },
    body: JSON.stringify({ requests: [...statements.map(s => ({ type: "execute", stmt: { sql: s.sql, args: (s.args || []).map(wire) } })), { type: "close" }] }),
  });
  if (!response.ok) throw new Error("Live storage unavailable");
  const body = await response.json();
  if (!Array.isArray(body?.results) || body.results.length !== statements.length + 1 || body.results.some((r: {type?: string}) => r?.type !== "ok")) throw new Error("Live storage unavailable");
  return body.results.slice(0, statements.length).map((r: {response?: {type?: string; result?: {rows?: unknown[]}}}) => {
    if (r.response?.type !== "execute" || !Array.isArray(r.response.result?.rows)) throw new Error("Invalid live storage response");
    return r.response.result.rows.map(row => {
      if (!Array.isArray(row)) throw new Error("Invalid live storage row");
      return row.map(fromWire);
    });
  });
}

async function ensureSchema() {
  const prefix = liveTablePrefix(), key = endpoint() + ":" + prefix;
  let pending = schemas.get(key);
  if (!pending) {
    const t = tables();
    pending = pipeline([
      { sql: `CREATE TABLE IF NOT EXISTS ${t.events} (event_key TEXT PRIMARY KEY, occurred_at INTEGER NOT NULL, received_at INTEGER NOT NULL, path TEXT NOT NULL, referrer TEXT NOT NULL, bytes INTEGER NOT NULL)` },
      { sql: `CREATE INDEX IF NOT EXISTS "${prefix}_time" ON ${t.events} (occurred_at)` },
      { sql: `CREATE TABLE IF NOT EXISTS ${t.minutes} (minute INTEGER PRIMARY KEY, pageviews INTEGER NOT NULL)` },
      { sql: `CREATE TABLE IF NOT EXISTS ${t.state} (id INTEGER PRIMARY KEY CHECK(id=1), started_at INTEGER NOT NULL, last_event_at INTEGER NOT NULL, last_received_at INTEGER NOT NULL, events INTEGER NOT NULL, bytes INTEGER NOT NULL, cleanup_at INTEGER NOT NULL DEFAULT 0)` },
      // These updates commit atomically with the insert, so retries cannot inflate totals.
      { sql: `CREATE TRIGGER IF NOT EXISTS "${prefix}_count" AFTER INSERT ON ${t.events} BEGIN
        INSERT INTO ${t.minutes} (minute,pageviews) VALUES ((NEW.occurred_at/60000)*60000,1) ON CONFLICT(minute) DO UPDATE SET pageviews=pageviews+1;
        INSERT INTO ${t.state} (id,started_at,last_event_at,last_received_at,events,bytes) VALUES (1,NEW.occurred_at,NEW.occurred_at,NEW.received_at,1,NEW.bytes)
        ON CONFLICT(id) DO UPDATE SET started_at=MIN(started_at,NEW.occurred_at),last_event_at=MAX(last_event_at,NEW.occurred_at),last_received_at=MAX(last_received_at,NEW.received_at),events=events+1,bytes=bytes+NEW.bytes;
        END` },
    ]).then(() => undefined);
    schemas.set(key, pending);
    pending.catch(() => schemas.delete(key));
  }
  await pending;
}

export async function ingestLiveEvents(events: LiveEvent[], now = Date.now()) {
  if (!events.length) return 0;
  await ensureSchema();
  const t = tables();
  // One bound JSON parameter avoids exceeding SQLite's variable limit on large batches.
  const rows = await pipeline([{ sql: `INSERT INTO ${t.events} (event_key,occurred_at,received_at,path,referrer,bytes)
    SELECT json_extract(value,'$.key'),json_extract(value,'$.timestamp'),?,json_extract(value,'$.path'),json_extract(value,'$.referrer'),json_extract(value,'$.bytes')
    FROM json_each(?) WHERE 1 ON CONFLICT(event_key) DO NOTHING RETURNING event_key`, args: [now, JSON.stringify(events)] }]);
  // Bounded cleanup is claimed once per minute across all function instances.
  const claimed = await pipeline([{ sql: `UPDATE ${t.state} SET cleanup_at=? WHERE id=1 AND cleanup_at<=? RETURNING id`, args: [now + MINUTE, now] }]);
  if (claimed[0].length) {
    await pipeline([
      { sql: `DELETE FROM ${t.events} WHERE event_key IN (SELECT event_key FROM ${t.events} WHERE occurred_at<=? ORDER BY occurred_at LIMIT 5000)`, args: [now - RAW_RETENTION] },
      { sql: `DELETE FROM ${t.minutes} WHERE minute IN (SELECT minute FROM ${t.minutes} WHERE minute<? ORDER BY minute LIMIT 5000)`, args: [now - 90 * DAY] },
    ]);
  }
  return rows[0].length;
}

const number = (value: Value | undefined) => typeof value === "number" ? value : 0;
const iso = (value: Value | undefined) => typeof value === "number" ? new Date(value).toISOString() : null;

export async function getLiveReport(windowMinutes: AudienciasLiveWindow, now = Date.now()): Promise<AudienciasLiveReport> {
  await ensureSchema();
  const t = tables(), current = Math.floor(now / MINUTE) * MINUTE;
  // Read one consistent snapshot; authorisation is independently rechecked before this function.
  const result = await pipeline([
    { sql: "BEGIN" },
    { sql: `SELECT started_at,last_event_at,last_received_at FROM ${t.state} WHERE id=1` },
    { sql: `SELECT COALESCE(SUM(occurred_at>=?),0),COALESCE(SUM(occurred_at>=?),0),COALESCE(SUM(occurred_at>=?),0),COALESCE(SUM(occurred_at>=?),0),COUNT(*) FROM ${t.events} WHERE occurred_at>=? AND occurred_at<=?`, args: [current, now - 5 * MINUTE, now - 15 * MINUTE, now - 30 * MINUTE, now - 60 * MINUTE, now] },
    { sql: `SELECT minute,pageviews FROM ${t.minutes} WHERE minute>=? AND minute<=? ORDER BY minute`, args: [current - 59 * MINUTE, current] },
    { sql: `SELECT path,COUNT(*) AS n FROM ${t.events} WHERE occurred_at>=? AND occurred_at<=? GROUP BY path ORDER BY n DESC,path LIMIT 25`, args: [now - windowMinutes * MINUTE, now] },
    { sql: `SELECT referrer,COUNT(*) AS n FROM ${t.events} WHERE occurred_at>=? AND occurred_at<=? GROUP BY referrer ORDER BY n DESC,referrer LIMIT 20`, args: [now - windowMinutes * MINUTE, now] },
    { sql: "ROLLBACK" },
  ]);
  const state = result[1][0], counts = result[2][0];
  const points = new Map(result[3].map(row => [number(row[0]), number(row[1])]));
  // A client's small clock skew must not make the current bar disagree with its total.
  points.set(current, number(counts?.[0]));
  const lastEvent = state ? number(state[1]) : null;
  const lastReceived = state ? number(state[2]) : null;
  return {
    ok: true, generatedAt: new Date(now).toISOString(),
    collectionStartedAt: iso(state?.[0]), lastEventAt: iso(state?.[1]), lastReceivedAt: iso(state?.[2]),
    windowMinutes, currentMinute: { start: new Date(current).toISOString(), pageviews: number(counts?.[0]) },
    windows: { 5: number(counts?.[1]), 15: number(counts?.[2]), 30: number(counts?.[3]), 60: number(counts?.[4]) },
    series: Array.from({ length: 60 }, (_, i) => { const minute = current - (59 - i) * MINUTE; return { minute: new Date(minute).toISOString(), pageviews: points.get(minute) || 0 }; }),
    pages: result[4].map(row => ({ path: String(row[0]), label: row[0] === "/" ? "Página inicial" : String(row[0]), pageviews: number(row[1]) })),
    referrers: result[5].map(row => ({ referrer: String(row[0]) || "Directo / origem não identificada", pageviews: number(row[1]) })),
    status: lastEvent === null || lastReceived === null ? "waiting" : now - lastEvent > 90_000 || now - lastReceived > 180_000 ? "delayed" : "live",
  };
}
