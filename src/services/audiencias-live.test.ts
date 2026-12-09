import { createHmac, randomUUID } from "node:crypto";
import { POST as receive } from "@/app/api/audiencias/drain/route";
import { GET as reportEndpoint } from "@/app/audiencias/directo/dados/route";
import { audienciasRequestAuthStatus } from "@/services/audiencias-auth";
import {
  LIVE_BODY_LIMIT,
  getLiveReport,
  ingestLiveEvents,
  liveConfigured,
  liveTablePrefix,
  parseLiveBatch,
  validDrainSignature,
} from "./audiencias-live";

jest.mock("@/services/audiencias-auth", () => ({
  ...jest.requireActual("@/services/audiencias-auth"),
  audienciasRequestAuthStatus: jest.fn(),
}));
jest.mock("@/services/audiencias-metadata", () => ({
  enrichAudienciasPages: jest.fn(async (rows: Array<{ key: string }>) =>
    rows.map(row => ({ ...row, path: row.key, title: "Verified title" }))
  ),
}));

// The same SQL runs locally in SQLite and optionally in isolated preview tables.
// Production and non-designated branches can never run the real-storage mode.
const live = process.env.AUDIENCIAS_LIVE_STORAGE_TEST === "true";
if (live && !(process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "feature/audiencias-em-directo")) {
  throw new Error("Real live-audience storage tests require the designated preview");
}
const realURL = live ? process.env.MYSQL_TURSO_DATABASE_URL : undefined;
const realToken = live ? process.env.MYSQL_TURSO_AUTH_TOKEN : undefined;
if (live && (!realURL || !realToken)) throw new Error("Missing isolated preview storage configuration");
const realFetch = globalThis.fetch;
const sqlite = (process as unknown as { getBuiltinModule: (name: string) => { DatabaseSync: new (path: string) => any } }).getBuiltinModule("node:sqlite");
const SECRET = "a".repeat(64);
const MINUTE = 60_000;
const DAY = 86_400_000;
const ORIGIN = "https://paginaum.pt";
const auth = jest.mocked(audienciasRequestAuthStatus);
let db: any;
let now: number;
let clock: jest.SpyInstance;
let unavailable: boolean;
let malformedStorage: boolean;
let sqlCalls: number;

function valueToWire(value: unknown) {
  if (value === null) return { type: "null" };
  if (typeof value === "number" && Number.isSafeInteger(value)) return { type: "integer", value: String(value) };
  if (typeof value === "string") return { type: "text", value };
  throw new Error("Unsupported fixture SQL value");
}
function fromWire(value: { type: string; value?: string }) {
  if (value.type === "null") return null;
  if (value.type === "integer") return Number(value.value);
  if (value.type === "text") return value.value;
  throw new Error("Unsupported fixture SQL argument");
}

async function inspect(sql: string, args: Array<string | number> = []): Promise<unknown[][]> {
  if (!live) {
    const statement = db.prepare(sql);
    statement.setReturnArrays(true);
    return statement.all(...args);
  }
  const endpoint = new URL(realURL!.replace(/^libsql:/, "https:")).href.replace(/\/+$/, "") + "/v2/pipeline";
  const result = await realFetch(endpoint, {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
    headers: { Authorization: "Bearer " + realToken, "Content-Type": "application/json" },
    body: JSON.stringify({ requests: [{ type: "execute", stmt: { sql, args: args.map(valueToWire) } }, { type: "close" }] }),
  });
  if (!result.ok) throw new Error("Fixture storage inspection unavailable");
  const body = await result.json();
  if (!Array.isArray(body.results) || body.results.some((item: { type?: string }) => item.type !== "ok")) throw new Error("Fixture storage inspection failed");
  return body.results[0].response.result.rows.map((row: Array<{ type: string; value?: string }>) => row.map(fromWire));
}

function event(overrides: Record<string, unknown> = {}) {
  return {
    schema: "vercel.analytics.v2", eventType: "pageview", timestamp: now - 1000,
    projectId: "prj_fixture_audience", ownerId: "team_fixture_audience",
    vercelEnvironment: "production", deviceId: 12345,
    origin: ORIGIN, path: "/2026/12/09/example/", referrer: "https://www.google.com/search?q=private",
    ...overrides,
  };
}
const signed = (raw: string) => createHmac("sha1", SECRET).update(raw).digest("hex");
function request(raw: string, headers: Record<string, string> = {}) {
  return new Request(ORIGIN + "/api/audiencias/drain", {
    method: "POST", body: raw,
    headers: { "Content-Type": "application/json", "x-vercel-signature": signed(raw), ...headers },
  });
}
function post(events: unknown[], headers: Record<string, string> = {}) { return receive(request(JSON.stringify(events), headers)); }
function privateHeaders(response: Response) {
  expect(response.headers.get("cache-control")).toMatch(/private/);
  expect(response.headers.get("cache-control")).toMatch(/no-store/);
  expect(response.headers.get("x-robots-tag")).toMatch(/noindex/);
}

beforeEach(() => {
  const namespace = (live ? "live_" : "unit_") + randomUUID().replace(/-/g, "");
  jest.replaceProperty(process, "env", {
    NODE_ENV: "test", VERCEL_ENV: "preview",
    AUDIENCIAS_LIVE_ENABLED: "true", AUDIENCIAS_LIVE_NAMESPACE: namespace,
    AUDIENCIAS_DRAIN_SECRET: SECRET,
    VERCEL_ANALYTICS_PROJECT_ID: "prj_fixture_audience", VERCEL_ANALYTICS_TEAM_ID: "team_fixture_audience",
    MYSQL_TURSO_DATABASE_URL: realURL || "libsql://db.example.invalid",
    MYSQL_TURSO_AUTH_TOKEN: realToken || "fixture-storage-token",
  });
  if (!live) db = new sqlite.DatabaseSync(":memory:");
  now = Date.parse("2026-12-09T12:34:30.000Z");
  clock = jest.spyOn(Date, "now").mockImplementation(() => now);
  unavailable = false; malformedStorage = false; sqlCalls = 0;
  auth.mockReset(); auth.mockResolvedValue("authorised");
  jest.spyOn(console, "info").mockImplementation(() => undefined);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
  jest.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    sqlCalls++;
    if (unavailable) return new Response(null, { status: 503 });
    if (malformedStorage) return Response.json({ results: [] });
    if (live) return realFetch(input, init);
    if (String(input) !== "https://db.example.invalid/v2/pipeline") throw new Error("Unexpected fixture network request");
    const body = JSON.parse(String(init?.body));
    const results = [];
    for (const operation of body.requests) {
      if (operation.type === "close") { results.push({ type: "ok", response: { type: "close" } }); continue; }
      try {
        const statement = db.prepare(operation.stmt.sql);
        statement.setReturnArrays(true);
        const rows: unknown[][] = statement.all(...(operation.stmt.args || []).map(fromWire));
        results.push({ type: "ok", response: { type: "execute", result: { rows: rows.map(row => row.map(valueToWire)) } } });
      } catch {
        results.push({ type: "error", error: { message: "Fixture SQL failed" } });
      }
    }
    return Response.json({ results });
  });
});

afterEach(async () => {
  if (live) {
    const prefix = liveTablePrefix();
    if (!/^p1_audience_live_v1_test_live_[a-f0-9]{32}$/.test(prefix)) throw new Error("Unsafe fixture cleanup scope");
    for (const suffix of ["events", "minutes", "state"]) await inspect(`DROP TABLE IF EXISTS "${prefix}_${suffix}"`);
  } else db.close();
  clock.mockRestore();
  jest.restoreAllMocks();
});
jest.setTimeout(live ? 120_000 : 15_000);

test("verifies the exact raw body and fails closed on missing, malformed, or altered signatures", async () => {
  const raw = JSON.stringify([event()]);
  expect(validDrainSignature(Buffer.from(raw), signed(raw))).toBe(true);
  expect(validDrainSignature(Buffer.from(raw + " "), signed(raw))).toBe(false);
  for (const signature of ["", "not-hex", "b".repeat(40), "a".repeat(42)]) {
    const response = await receive(request(raw, { "x-vercel-signature": signature }));
    expect(response.status).toBe(403);
    privateHeaders(response);
  }
  expect(sqlCalls).toBe(0);
  expect((await receive(request(raw + " ", { "x-vercel-signature": signed(raw) }))).status).toBe(403);
});

test("rejects malformed JSON, non-array payloads, wrong content types, compression and oversized bodies", async () => {
  for (const raw of ["{", "{}", "[null]", "[42]"]) expect((await receive(request(raw))).status).toBe(400);
  expect((await post([], { "Content-Type": "text/plain" })).status).toBe(415);
  expect((await post([], { "Content-Encoding": "gzip" })).status).toBe(415);
  expect((await post([], { "Content-Length": String(LIVE_BODY_LIMIT + 1) })).status).toBe(413);
  const oversized = "[\"" + "x".repeat(LIVE_BODY_LIMIT) + "\"]";
  expect((await receive(request(oversized))).status).toBe(413);
  expect(sqlCalls).toBe(0);
});

test("ignores other projects, owners, origins, preview, custom events and internal routes", async () => {
  const excluded = [
    event({ projectId: "prj_other" }), event({ ownerId: "team_other" }),
    event({ vercelEnvironment: "preview" }), event({ vercelEnvironment: "development" }),
    event({ origin: "https://paginaum.pt.evil.invalid" }), event({ origin: "https://user:pass@paginaum.pt" }),
    event({ origin: "http://paginaum.pt" }), event({ origin: "https://paginaum.pt:444" }),
    event({ eventType: "event", eventName: "click" }), event({ schema: "unrecognised" }),
    ...["/audiencia", "/audiencias/directo", "/admin", "/admin-cultura", "/api/audiencias/drain", "/_next/static", "/wp-admin/a", "/%61udiencias/directo", "//elsewhere.invalid", "/\\elsewhere.invalid"].map(path => event({ path })),
  ];
  expect(parseLiveBatch(excluded)).toEqual([]);
  expect((await post(excluded)).status).toBe(200);
  expect(sqlCalls).toBe(0);
});

test("accepts v1 and v2 and stores only the timestamp, path, origin host and event fingerprint", async () => {
  const source = event({
    schema: "vercel.analytics.v1", sessionId: 98765, ip: "203.0.113.1",
    path: "/2026/12/09/example/?email=private@example.invalid#account",
    origin: "https://www.paginaum.pt", queryParams: "private=value",
  });
  const projection = parseLiveBatch([source])[0];
  expect(projection.path).toBe("/2026/12/09/example");
  expect(projection.referrer).toBe("google.com");
  expect(Object.keys(projection).sort()).toEqual(["bytes", "key", "path", "referrer", "timestamp"]);
  expect(projection.key).toMatch(/^[a-f0-9]{64}$/);
  await ingestLiveEvents([projection]);
  const stored = JSON.stringify(await inspect(`SELECT * FROM "${liveTablePrefix()}_events"`));
  for (const privateValue of ["private@example.invalid", "private=value", "203.0.113.1", "98765", "12345"]) expect(stored).not.toContain(privateValue);
  expect(parseLiveBatch([event({ schema: "vercel.analytics.v2" })])).toHaveLength(1);
});

test("canonical fingerprints ignore object key order but retain distinct timestamps and devices", async () => {
  const one = event();
  const reordered = Object.fromEntries(Object.entries(one).reverse());
  const projections = parseLiveBatch([one, reordered, event({ timestamp: now - 1001 }), event({ deviceId: 54321 })]);
  expect(projections[0].key).toBe(projections[1].key);
  expect(new Set(projections.map(item => item.key)).size).toBe(3);
  expect(await ingestLiveEvents(projections)).toBe(3);
  expect(await ingestLiveEvents(projections)).toBe(0);
  const prefix = liveTablePrefix();
  expect(await inspect(`SELECT COUNT(*) FROM "${prefix}_events"`)).toEqual([[3]]);
  expect(await inspect(`SELECT SUM(pageviews) FROM "${prefix}_minutes"`)).toEqual([[3]]);
  expect(await inspect(`SELECT events FROM "${prefix}_state"`)).toEqual([[3]]);
});

test("counts the exact current minute and rolling windows without counting future events", async () => {
  const current = Math.floor(now / MINUTE) * MINUTE;
  const timestamps = [now, current, current - 1, now - 5 * MINUTE, now - 5 * MINUTE - 1, now - 15 * MINUTE, now - 15 * MINUTE - 1, now - 30 * MINUTE, now - 30 * MINUTE - 1, now - 60 * MINUTE, now - 60 * MINUTE - 1, now + 1000];
  await ingestLiveEvents(parseLiveBatch(timestamps.map((timestamp, i) => event({ timestamp, deviceId: i, path: i % 2 ? "/b" : "/a" }))));
  const report = await getLiveReport(15);
  expect(report.currentMinute).toEqual({ start: new Date(current).toISOString(), pageviews: 2 });
  expect(report.windows).toEqual({ 5: 4, 15: 6, 30: 8, 60: 10 });
  expect(report.series).toHaveLength(60);
  expect(report.series[59]).toEqual({ minute: new Date(current).toISOString(), pageviews: 2 });
  expect(report.pages.reduce((sum, row) => sum + row.pageviews, 0)).toBe(6);
  expect(report.referrers).toEqual([{ referrer: "google.com", pageviews: 6 }]);
  expect(report.status).toBe("live");
});

test("uses event time for late arrivals, while separately reporting receipt time", async () => {
  const firstReceivedAt = now;
  const receptionMinute = Math.floor(firstReceivedAt / MINUTE) * MINUTE;
  const timestamp = now - 4 * MINUTE;
  await ingestLiveEvents(parseLiveBatch([event({ timestamp })]));
  const report = await getLiveReport(5);
  expect(report.currentMinute.pageviews).toBe(0);
  expect(report.windows[5]).toBe(1);
  expect(report.lastEventAt).toBe(new Date(timestamp).toISOString());
  expect(report.lastReceivedAt).toBe(new Date(now).toISOString());
  expect(report.collectionStartedAt).toBe(new Date(timestamp).toISOString());
  expect(report.status).toBe("delayed");

  // An older event arriving later extends coverage, without rewinding lastEventAt.
  now += 2000;
  const olderTimestamp = timestamp - 2 * MINUTE;
  await ingestLiveEvents(parseLiveBatch([event({ timestamp: olderTimestamp, deviceId: 67890 })]));
  const later = await getLiveReport(15);
  expect(later.collectionStartedAt).toBe(new Date(olderTimestamp).toISOString());
  expect(later.lastEventAt).toBe(new Date(timestamp).toISOString());
  expect(later.lastReceivedAt).toBe(new Date(now).toISOString());
  expect(later.lastReceivedAt).not.toBe(new Date(firstReceivedAt).toISOString());
  expect(later.currentMinute.pageviews).toBe(0);
  expect(later.series.find(point => Date.parse(point.minute) === receptionMinute)?.pageviews).toBe(0);
  expect(later.series.find(point => Date.parse(point.minute) === Math.floor(olderTimestamp / MINUTE) * MINUTE)?.pageviews).toBe(1);
  expect(later.windows[5]).toBe(1);
  expect(later.windows[15]).toBe(2);
});

test("shows waiting before first reception and preserves a real zero after events age out", async () => {
  const empty = await getLiveReport(5);
  expect(empty.status).toBe("waiting");
  expect(empty.lastEventAt).toBeNull();
  expect(empty.collectionStartedAt).toBeNull();
  expect(empty.windows).toEqual({ 5: 0, 15: 0, 30: 0, 60: 0 });
  await ingestLiveEvents(parseLiveBatch([event()]));
  now += 61 * MINUTE;
  const later = await getLiveReport(5);
  expect(later.windows).toEqual({ 5: 0, 15: 0, 30: 0, 60: 0 });
  expect(later.lastEventAt).not.toBeNull();
  expect(later.status).toBe("delayed");
});

test("the delivery validation header cannot add sample traffic and still requires a valid signature", async () => {
  expect((await post([event()], { "x-p1-audiencias-test": "1" })).status).toBe(200);
  expect(sqlCalls).toBe(0);
  expect((await post([event()], { "x-p1-audiencias-test": "1", "x-vercel-signature": "b".repeat(40) })).status).toBe(403);
  expect(sqlCalls).toBe(0);
});

test("rejects old or invalid timestamps and tolerates at most one minute of client clock skew", () => {
  const invalid = [now - 7 * DAY, now - 8 * DAY, now + MINUTE + 1, "2026-12-09", null, 123.5];
  expect(parseLiveBatch(invalid.map(timestamp => event({ timestamp })))).toEqual([]);
  expect(parseLiveBatch([event({ timestamp: now - 7 * DAY + 1 }), event({ timestamp: now + MINUTE })])).toHaveLength(2);
});

test("expires event projections after seven days and minute aggregates after ninety days", async () => {
  const original = parseLiveBatch([event()]);
  await ingestLiveEvents(original);
  const prefix = liveTablePrefix();
  const initialMinute = Math.floor(original[0].timestamp / MINUTE) * MINUTE;
  now += 8 * DAY;
  await ingestLiveEvents(parseLiveBatch([event({ deviceId: 888 })]));
  expect(await inspect(`SELECT COUNT(*) FROM "${prefix}_events" WHERE event_key=?`, [original[0].key])).toEqual([[0]]);
  expect(await inspect(`SELECT pageviews FROM "${prefix}_minutes" WHERE minute=?`, [initialMinute])).toEqual([[1]]);
  now += 83 * DAY;
  await ingestLiveEvents(parseLiveBatch([event({ deviceId: 999 })]));
  expect(await inspect(`SELECT COUNT(*) FROM "${prefix}_minutes" WHERE minute=?`, [initialMinute])).toEqual([[0]]);
  expect(await inspect(`SELECT COUNT(*) FROM "${prefix}_events"`)).toEqual([[1]]);
});

test("batch failure rolls back both projections and trigger totals before a successful retry", async () => {
  await getLiveReport(15);
  const prefix = liveTablePrefix();
  await inspect(`CREATE TRIGGER "${prefix}_fixture_failure" BEFORE INSERT ON "${prefix}_events" WHEN NEW.path='/fail' BEGIN SELECT RAISE(ABORT,'fixture'); END`);
  const batch = [event({ path: "/ok" }), event({ path: "/fail", deviceId: 67890 })];
  expect((await post(batch)).status).toBe(503);
  expect(await inspect(`SELECT COUNT(*) FROM "${prefix}_events"`)).toEqual([[0]]);
  expect(await inspect(`SELECT COUNT(*) FROM "${prefix}_minutes"`)).toEqual([[0]]);
  expect(await inspect(`SELECT COUNT(*) FROM "${prefix}_state"`)).toEqual([[0]]);
  await inspect(`DROP TRIGGER "${prefix}_fixture_failure"`);
  expect((await post(batch)).status).toBe(200);
  expect((await getLiveReport(15)).windows[15]).toBe(2);
});

test("storage outages and malformed responses return 503 without falsely acknowledging durable reception", async () => {
  unavailable = true;
  expect((await post([event()])).status).toBe(503);
  unavailable = false; malformedStorage = true;
  expect((await post([event()])).status).toBe(503);
  malformedStorage = false;
  expect((await post([event()])).status).toBe(200);
  expect((await getLiveReport(15)).windows[15]).toBe(1);
});

test("read access is checked before any database query and all responses are private", async () => {
  auth.mockResolvedValue("unauthorised");
  const denied = await reportEndpoint(new Request(ORIGIN + "/audiencias/directo/dados?minutes=15"));
  expect(denied.status).toBe(401); privateHeaders(denied);
  expect(sqlCalls).toBe(0);
  auth.mockResolvedValue("unconfigured");
  const missing = await reportEndpoint(new Request(ORIGIN + "/audiencias/directo/dados"));
  expect(missing.status).toBe(503); privateHeaders(missing);
  expect(sqlCalls).toBe(0);
});

test("read endpoint validates windows, returns source errors and enriches authorised rows", async () => {
  for (const minutes of ["1", "0", "15.0", "-5", "999"]) {
    const invalid = await reportEndpoint(new Request(ORIGIN + "/audiencias/directo/dados?minutes=" + minutes));
    expect(invalid.status).toBe(400); privateHeaders(invalid);
  }
  expect(sqlCalls).toBe(0);
  await ingestLiveEvents(parseLiveBatch([event()]));
  const accepted = await reportEndpoint(new Request(ORIGIN + "/audiencias/directo/dados?minutes=5"));
  expect(accepted.status).toBe(200); privateHeaders(accepted);
  const body = await accepted.json();
  expect(body.windowMinutes).toBe(5);
  expect(body.pages[0].label).toBe("Verified title");
  unavailable = true;
  const outage = await reportEndpoint(new Request(ORIGIN + "/audiencias/directo/dados"));
  expect(outage.status).toBe(503); privateHeaders(outage);
  expect((await outage.json()).code).toBe("SOURCE_UNAVAILABLE");
});

test("missing feature configuration and unsafe namespaces fail closed", async () => {
  expect(liveConfigured()).toBe(true);
  process.env.AUDIENCIAS_LIVE_ENABLED = "false";
  expect((await post([event()])).status).toBe(503);
  process.env.AUDIENCIAS_LIVE_ENABLED = "true";
  const namespace = process.env.AUDIENCIAS_LIVE_NAMESPACE;
  process.env.AUDIENCIAS_LIVE_NAMESPACE = "bad\";DROP TABLE anything;--";
  expect(liveConfigured()).toBe(false);
  expect((await post([event()])).status).toBe(503);
  process.env.AUDIENCIAS_LIVE_NAMESPACE = namespace;
  expect(sqlCalls).toBe(0);
});
