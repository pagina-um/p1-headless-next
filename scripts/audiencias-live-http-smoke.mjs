// Compiled HTTP smoke test. All synthetic records stay in disposable preview tables.
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { randomBytes, randomUUID, createHash, createHmac } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";

if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "feature/audiencias-em-directo" || process.env.AUDIENCIAS_LIVE_ENABLED !== "true") process.exit(0);
const namespace = "http_" + randomUUID().replace(/-/g, "");
const prefix = "p1_audience_live_v1_test_" + namespace;
const accessTable = "p1_audience_v3_test_" + namespace;
const secret = randomBytes(32).toString("hex");
const token = randomBytes(32).toString("hex");
const cookie = "__Secure-p1_audiencias_access=" + token;
const digest = value => createHash("sha256").update(value).digest("hex");
const check = (condition, label) => { if (!condition) throw new Error(label); };
let child, exited = false, stage = "CONFIG";
const endpoint = new URL(process.env.MYSQL_TURSO_DATABASE_URL.trim().replace(/^libsql:/, "https:")).href.replace(/\/+$/, "") + "/v2/pipeline";

async function sql(query, args = []) {
  const r = await fetch(endpoint, { method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000), headers: { Authorization: "Bearer " + process.env.MYSQL_TURSO_AUTH_TOKEN.trim(), "Content-Type": "application/json" }, body: JSON.stringify({ requests: [{ type: "execute", stmt: { sql: query, args: args.map(value => typeof value === "number" ? { type: "integer", value: String(value) } : { type: "text", value }) } }, { type: "close" }] }) });
  check(r.ok, "DB_HTTP");
  const data = await r.json();
  check(Array.isArray(data.results) && data.results.every(result => result.type === "ok"), "DB_RESULT");
  return data.results[0].response.result.rows;
}
function privateHeaders(r) {
  check(/private/.test(r.headers.get("cache-control") || "") && /no-store/.test(r.headers.get("cache-control") || ""), "PRIVATE_CACHE");
  check(/noindex/.test(r.headers.get("x-robots-tag") || ""), "NOINDEX");
}

try {
  stage = "START";
  const port = await new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => { const p = server.address().port; server.close(() => resolve(p)); });
  });
  const base = "http://127.0.0.1:" + port;
  child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    stdio: "ignore", env: { ...process.env, NODE_ENV: "production", AUDIENCIAS_LIVE_NAMESPACE: namespace, AUDIENCIAS_ACCESS_NAMESPACE: namespace, AUDIENCIAS_DRAIN_SECRET: secret, AUDIENCIAS_ACCESS_ENABLED: "true", VERCEL_ANALYTICS_TOKEN: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "" },
  });
  child.on("exit", () => { exited = true; });
  const req = (path, options = {}) => fetch(base + path, { ...options, headers: { Host: "localhost:" + port, ...options.headers }, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(20000) });
  let ready = false;
  for (let i = 0; i < 40 && !exited; i++) {
    try { if ((await req("/audiencias/entrar")).status === 200) { ready = true; break; } } catch { /* Wait for the compiled server. */ }
    await pause(500);
  }
  check(ready, "SERVER_READY");
  stage = "ANONYMOUS";
  const anonymous = await req("/audiencias/directo/dados");
  check(anonymous.status === 401, "DATA_PRIVATE"); privateHeaders(anonymous);
  const entry = await req("/audiencias/directo");
  check(entry.status === 307 && (entry.headers.get("location") || "").endsWith("/audiencias/entrar"), "LOGIN_REDIRECT");
  check((await req("/api/audiencias/drain", { method: "POST", headers: { "Content-Type": "application/json" }, body: "[]" })).status === 403, "SIGNATURE_REQUIRED");
  check((await req("/api/audiencias/drain")).status === 405, "NO_PUBLIC_READ");
  // An unknown synthetic session causes only the isolated access schema to initialise.
  check((await req("/audiencias/directo/dados", { headers: { Cookie: cookie } })).status === 401, "UNKNOWN_SESSION");
  await sql(`INSERT INTO "${accessTable}" (kind,id,payload,expires) VALUES ('session',?,?,?)`, [digest(token), JSON.stringify({ email: "pavieira@paginaum.pt", role: "admin", generation: "admin" }), Date.now() + 600000]);
  const getReport = async () => {
    const r = await req("/audiencias/directo/dados?minutes=15", { headers: { Cookie: cookie } });
    privateHeaders(r); check(r.status === 200, "REPORT_HTTP"); return r.json();
  };
  const initial = await getReport();
  check(initial.status === "waiting" && initial.lastEventAt === null, "WAITING_NOT_ZERO");
  stage = "INGESTION";
  const now = Date.now();
  const events = [1000, 6 * 60000, 16 * 60000, 31 * 60000, 61 * 60000].map((age, index) => ({
    schema: "vercel.analytics.v2", eventType: "pageview", timestamp: now - age,
    projectId: process.env.VERCEL_ANALYTICS_PROJECT_ID, ownerId: process.env.VERCEL_ANALYTICS_TEAM_ID,
    vercelEnvironment: "production", origin: "https://paginaum.pt", path: "/projectos/audiencias-smoke-" + namespace,
    deviceId: index, referrer: "https://example.invalid/path?secret=not-stored",
  }));
  async function deliver(items, test = false) {
    const body = JSON.stringify(items);
    return req("/api/audiencias/drain", { method: "POST", headers: { "Content-Type": "application/json", "x-vercel-signature": createHmac("sha1", secret).update(body).digest("hex"), ...(test ? { "x-p1-audiencias-test": "1" } : {}) }, body });
  }
  check((await deliver(events, true)).status === 200, "SIGNED_DRY_RUN");
  check((await getReport()).status === "waiting", "DRY_RUN_NO_RECORDS");
  check((await deliver(events)).status === 200, "INGEST_HTTP");
  check((await deliver(events)).status === 200, "RETRY_HTTP");
  let report = await getReport();
  check(report.windows[5] === 1 && report.windows[15] === 2 && report.windows[30] === 3 && report.windows[60] === 4, "EXACT_WINDOWS_AND_RETRY");
  check(report.pages.length === 1 && report.pages[0].pageviews === 2, "PAGE_RANKING");
  check(report.referrers[0].referrer === "example.invalid" && report.referrers[0].pageviews === 2, "REFERRER_HOST_ONLY");
  check(report.series.length === 60 && report.lastReceivedAt && report.lastEventAt && report.collectionStartedAt, "FRESHNESS");
  check((await deliver([{ ...events[0], projectId: "another_project" }, { ...events[0], vercelEnvironment: "preview" }])).status === 200, "OUT_OF_SCOPE_ACK");
  report = await getReport(); check(report.windows[60] === 4, "OUT_OF_SCOPE_NOT_COUNTED");
  stage = "PRIVATE_PAGE";
  const page = await req("/audiencias/directo", { headers: { Cookie: cookie } });
  privateHeaders(page); check(page.status === 200 && (await page.text()).includes("Em directo"), "COMPILED_PAGE");
  check((await req("/audiencias/directo/dados?minutes=7", { headers: { Cookie: cookie } })).status === 400, "INVALID_WINDOW");
  await sql(`DELETE FROM "${accessTable}" WHERE kind='session' AND id=?`, [digest(token)]);
  check((await req("/audiencias/directo/dados", { headers: { Cookie: cookie } })).status === 401, "SESSION_RECHECKED");
  console.log("AUDIENCIAS_LIVE HTTP_SMOKE_OK");
} catch {
  console.error("AUDIENCIAS_LIVE HTTP_SMOKE_FAILED " + stage);
  process.exitCode = 1;
} finally {
  if (child && !exited) child.kill();
  try {
    check(/^p1_audience_live_v1_test_http_[a-f0-9]{32}$/.test(prefix) && /^p1_audience_v3_test_http_[a-f0-9]{32}$/.test(accessTable), "CLEANUP_SCOPE");
    for (const suffix of ["events", "minutes", "state"]) await sql(`DROP TABLE IF EXISTS "${prefix}_${suffix}"`);
    await sql(`DROP TABLE IF EXISTS "${accessTable}"`);
  } catch { console.error("AUDIENCIAS_LIVE HTTP_CLEANUP_FAILED"); process.exitCode = 1; }
}
