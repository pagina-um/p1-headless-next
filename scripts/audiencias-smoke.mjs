import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as pause } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const enabled = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "feature/audiencias";
const required = process.argv.includes("--required-preview");
const cookieName = "__Secure-p1_audiencias";
const root = fileURLToPath(new URL("../", import.meta.url));
let stage = "CONFIG";

class SmokeFailure extends Error {
  constructor(code) { super(code); this.code = code; }
}
function check(condition, code) { if (!condition) throw new SmokeFailure(code); }
function httpCode(status) {
  return ({ 400: "HTTP_400", 401: "HTTP_401", 403: "HTTP_403", 429: "HTTP_429", 500: "HTTP_500", 502: "HTTP_502", 503: "HTTP_503", 504: "HTTP_504" })[status] || "HTTP_STATUS";
}
function privateHeaders(response) {
  check(/\bprivate\b/.test(response.headers.get("cache-control") || "") && /\bno-store\b/.test(response.headers.get("cache-control") || ""), "CACHE_HEADERS");
  check(/\bnoindex\b/.test(response.headers.get("x-robots-tag") || ""), "ROBOTS_HEADER");
  check(!response.headers.has("www-authenticate"), "NATIVE_AUTH_CHALLENGE");
}
function metric(value) { return Number.isSafeInteger(value) && value >= 0; }
function relation(left, right) { return left === right ? "EQUAL" : left < right ? "LOWER" : "HIGHER"; }
function environmentDiagnostic(body, selected, reference) {
  check(Array.isArray(body?.data) && body.data.every((row) => row && typeof row === "object" && metric(row.pageviews)), "DIAGNOSTIC_CONTRACT");
  const rows = body.data;
  const isOther = (value) => typeof value === "string" && ["others", "__others__", "__other__"].includes(value.toLowerCase());
  const time = (value) => typeof value === "string" || typeof value === "number" ? new Date(value).getTime() : NaN;
  const since = Date.parse(selected.since);
  const until = Date.parse(selected.until);
  const delta = (value, expected) => Number.isFinite(time(value)) ? time(value) - expected : null;
  const query = body.query;
  const production = rows.filter((row) => row.environment === "production" || row.groupId === "production");
  const single = rows.length === 1 && production.length === 1;
  // Only structural counts, time offsets and comparisons are returned; never audience values.
  return {
    knownKeys: ["environment", "groupId", "timestamp", "pageviews", "visitors"].filter((key) => rows.some((row) => Object.hasOwn(row, key))),
    rowCount: rows.length, singleProductionGroup: single,
    productionDimensionRows: rows.filter((row) => row.environment === "production").length,
    productionGroupIdRows: rows.filter((row) => row.groupId === "production").length,
    otherRows: rows.filter((row) => isOther(row.environment) || isOther(row.groupId)).length,
    visitorsMetricPresent: single && metric(production[0].visitors),
    querySinceDeltaMs: delta(query?.since, since), queryUntilDeltaMs: delta(query?.until, until),
    queryGroupByIsEnvironment: query?.groupBy === "environment" || (Array.isArray(query?.groupBy) && query.groupBy.includes("environment")),
    queryLimit: Number.isInteger(query?.limit) && query.limit >= 1 && query.limit <= 100 ? query.limit : null,
    pageviewsVsReference: single && metric(reference) ? relation(production[0].pageviews, reference) : null,
  };
}
function reportContract(report, filters) {
  check(report?.ok === true && metric(report.totals?.pageviews) && (report.totals?.visitors === null || metric(report.totals?.visitors)), "REPORT_CONTRACT");
  check(report.source?.provider === "Vercel Web Analytics" && report.source.cache === "live" && report.source.snapshotStored === false, "REPORT_NOT_LIVE");
  check(report.filters?.from === filters.from && report.filters?.to === filters.to && report.filters?.path === (filters.path || "") && report.filters?.pathMode === "exact" && report.filters?.excludeInternal === true && report.filters?.compare === false, "REPORT_FILTERS");
  check(report.period?.timezone === "Europe/Lisbon" && report.period.from === filters.from && report.period.to === filters.to && Number.isFinite(Date.parse(report.period.since)) && Number.isFinite(Date.parse(report.period.until)), "REPORT_PERIOD");
  check(Array.isArray(report.series) && report.series.every((point) => typeof point.date === "string" && metric(point.pageviews) && point.visitors === null), "SERIES_CONTRACT");
  for (const ranking of [report.pages, report.referrers, report.countries, report.devices]) {
    check(Array.isArray(ranking?.rows) && ranking.rows.length <= 100 && typeof ranking.truncated === "boolean" && metric(ranking.coveredPageviews), "RANKING_CONTRACT");
    check(ranking.rows.every((row) => typeof row.key === "string" && metric(row.pageviews) && (row.visitors === null || metric(row.visitors))), "ROW_CONTRACT");
    check(ranking.other === null || (metric(ranking.other?.pageviews) && (ranking.other?.visitors === null || metric(ranking.other?.visitors))), "OTHERS_CONTRACT");
  }
  check(report.pages.rows.every((row) => typeof row.path === "string" && typeof row.title === "string" && Array.isArray(row.categories)), "PAGE_CONTRACT");
}
function sessionCookie(response, clearing = false) {
  const cookies = response.headers.getSetCookie?.() || [response.headers.get("set-cookie") || ""];
  const value = cookies.find((item) => item.startsWith(`${cookieName}=`));
  check(typeof value === "string", "COOKIE_MISSING");
  const [pair, ...parts] = value.split(";").map((part) => part.trim());
  const attributes = new Set(parts.map((part) => part.toLowerCase()));
  check(attributes.has("httponly") && attributes.has("secure") && attributes.has("samesite=strict") && attributes.has("path=/audiencias"), "COOKIE_FLAGS");
  check(attributes.has(`max-age=${clearing ? 0 : 28800}`), "COOKIE_EXPIRY");
  check(clearing ? pair === `${cookieName}=` : /^__Secure-p1_audiencias=[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(pair), "COOKIE_FORMAT");
  return pair;
}

async function smoke() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  check(username && password && token, "MISSING_CONFIGURATION");
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 180_000);
  const interrupt = () => controller.abort();
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", interrupt);
  let child;
  let exited = false;
  let childExit = Promise.resolve();
  const kill = (signal) => {
    if (!child?.pid) return;
    try { process.kill(process.platform === "win32" ? child.pid : -child.pid, signal); } catch { /* Already stopped. */ }
  };
  try {
    stage = "SERVER_START";
    const port = await new Promise((resolve, reject) => {
      const reservation = createServer();
      reservation.once("error", reject);
      reservation.listen(0, "127.0.0.1", () => {
        const address = reservation.address();
        reservation.close((error) => error ? reject(error) : resolve(address.port));
      });
    });
    check(!controller.signal.aborted, "TIMEOUT");
    const transportOrigin = `http://127.0.0.1:${port}`;
    // NextURL canonicalises loopback IPs to localhost, including NextRequest.url.
    // Keep the connection pinned to IPv4 loopback while matching the server's origin.
    const origin = `http://localhost:${port}`;
    child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)], {
      cwd: root, stdio: "ignore", detached: process.platform !== "win32",
      // Avoid shared snapshots hiding the live integration or writing to Redis during this check.
      env: { ...process.env, NODE_ENV: "production", KV_REST_API_URL: "", KV_REST_API_TOKEN: "" },
    });
    childExit = new Promise((resolve) => {
      const finish = () => { exited = true; resolve(); };
      child.once("exit", finish);
      child.once("error", finish);
    });
    async function request(url, options = {}, expected = 200, json = true, timeout = 50_000) {
      const response = await fetch(url, { ...options, redirect: options.redirect || "error", cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(timeout)]) });
      check(response.status === expected, httpCode(response.status));
      if (!json) { await response.body?.cancel(); return { response }; }
      check((response.headers.get("content-type") || "").includes("application/json"), "CONTENT_TYPE");
      const reader = response.body?.getReader();
      check(reader, "EMPTY_BODY");
      const chunks = [];
      let size = 0;
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          check(size <= 1024 * 1024, "RESPONSE_SIZE");
          chunks.push(part.value);
        }
        return { response, body: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
      } finally { await reader.cancel().catch(() => undefined); reader.releaseLock(); }
    }
    const browserHeaders = { Host: new URL(origin).host, "Sec-Fetch-Site": "same-origin", "Sec-Fetch-Mode": "cors", "Sec-Fetch-Dest": "empty" };
    const local = (path, options = {}, expected = 200, json = true, timeout) => {
      const url = new URL(path, transportOrigin);
      check(url.origin === transportOrigin, "LOCAL_ORIGIN");
      return request(url, { ...options, headers: { ...browserHeaders, ...options.headers } }, expected, json, timeout);
    };
    const readyBy = Date.now() + 20_000;
    let ready = false;
    while (!ready && Date.now() < readyBy && !controller.signal.aborted && !exited) {
      try { await local("/audiencias/entrar", {}, 200, false, 1500); ready = true; }
      catch { await pause(250); }
    }
    check(ready, "SERVER_NOT_READY");

    stage = "ANONYMOUS";
    const anonymous = await local("/audiencias", { redirect: "manual" }, 307, false);
    check(anonymous.response.headers.get("location") === `${origin}/audiencias/entrar`, "LOGIN_REDIRECT");
    privateHeaders(anonymous.response);
    const denied = await local("/audiencias/dados", {}, 401);
    privateHeaders(denied.response);
    check(denied.body?.ok === false && denied.body.code === "UNAUTHORISED", "ANONYMOUS_CONTRACT");

    stage = "LOGIN";
    const login = await local("/audiencias/entrar/autenticar", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
    check(login.body?.ok === true, "LOGIN_CONTRACT");
    privateHeaders(login.response);
    const cookie = sessionCookie(login.response);
    const headers = { Cookie: cookie };
    const page = await local("/audiencias", { headers }, 200, false);
    privateHeaders(page.response);
    console.log("AUDIENCIAS_SMOKE AUTH_OK");

    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit" }).formatToParts(new Date());
    const year = Number(parts.find((part) => part.type === "year").value);
    const month = Number(parts.find((part) => part.type === "month").value);
    const monthFilters = { from: new Date(Date.UTC(year, month - 2, 1)).toISOString().slice(0, 10), to: new Date(Date.UTC(year, month - 1, 0)).toISOString().slice(0, 10) };
    async function report(filters) {
      const params = new URLSearchParams({ ...filters, compare: "false", granularity: "day", pathMode: "exact", excludeInternal: "true", limit: "100" });
      const result = await local(`/audiencias/dados?${params}`, { headers });
      privateHeaders(result.response);
      reportContract(result.body, filters);
      return result.body;
    }
    stage = "REPORT_MONTH";
    const monthly = await report(monthFilters);
    check(monthly.totals.pageviews > 0, "MONTH_EMPTY");
    const source = new URL("https://api.vercel.com/v1/query/web-analytics/visits/count");
    source.search = new URLSearchParams({
      projectId: process.env.VERCEL_ANALYTICS_PROJECT_ID || "p1-headless-next",
      teamId: process.env.VERCEL_ANALYTICS_TEAM_ID || "team_gH7qlXOtULvLjrvL0lcVFu4K",
      since: monthly.period.since, until: monthly.period.until,
      filter: ["environment eq 'production'", ...["/admin", "/audiencias", "/api/", "/_next/"].map((prefix) => `not startswith(requestPath, '${prefix}')`)].join(" and "),
    }).toString();
    const seriesSum = monthly.series.reduce((sum, point) => sum + point.pageviews, 0);
    const seriesMatches = monthly.coverage?.seriesComplete === true && seriesSum === monthly.totals.pageviews;
    if (!seriesMatches) {
      console.log("AUDIENCIAS_SMOKE DIAG_REPORT", JSON.stringify({
        seriesComplete: monthly.coverage?.seriesComplete === true,
        seriesPoints: monthly.series.length, sumVsTotal: relation(seriesSum, monthly.totals.pageviews),
        rankingsVsTotal: [monthly.pages, monthly.referrers, monthly.countries, monthly.devices].map((ranking) => relation(ranking.coveredPageviews + (ranking.other?.pageviews || 0), monthly.totals.pageviews)),
        pageRowsWithPaths: monthly.pages.rows.filter((row) => row.path.startsWith("/")).length,
        nonEmptyDimensionKeys: [monthly.referrers, monthly.countries, monthly.devices].map((ranking) => ranking.rows.filter((row) => row.key !== "").length),
        metadataResolved: monthly.coverage.metadataResolved,
      }));
      try {
        const start = Date.parse(monthly.period.since);
        const ranges = [
          { since: monthly.period.since, until: monthly.period.until },
          { since: new Date(start + 23 * 3_600_000).toISOString(), until: new Date(start + 47 * 3_600_000 - 1).toISOString() },
          { since: new Date(start + (5 * 60 + 17) * 60_000 + 12_123).toISOString(), until: new Date(start + (6 * 60 + 23) * 60_000 + 17_456).toISOString() },
        ];
        const probe = (selected, environment) => {
          const url = new URL(source);
          url.searchParams.set("since", selected.since);
          url.searchParams.set("until", selected.until);
          if (environment) {
            url.pathname = "/v1/query/web-analytics/visits/aggregate";
            url.searchParams.set("by", "environment");
            url.searchParams.set("limit", "100");
          }
          return request(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }, 200, true, 15_000);
        };
        const nextBoundary = { ...ranges[0], until: new Date(Date.parse(ranges[0].until) + 1).toISOString() };
        const samples = await Promise.all([...ranges.map((selected) => probe(selected, true)), probe(nextBoundary, false)]);
        console.log("AUDIENCIAS_SMOKE DIAG_ENV_MONTH", JSON.stringify(environmentDiagnostic(samples[0].body, ranges[0], seriesSum)));
        console.log("AUDIENCIAS_SMOKE DIAG_ENV_SHIFTED_DAY", JSON.stringify(environmentDiagnostic(samples[1].body, ranges[1])));
        console.log("AUDIENCIAS_SMOKE DIAG_ENV_INTRADAY", JSON.stringify(environmentDiagnostic(samples[2].body, ranges[2])));
        const count = samples[3].body;
        check(metric(count?.data?.pageviews), "DIAGNOSTIC_COUNT_CONTRACT");
        const production = samples[0].body.data.find((row) => row.environment === "production" || row.groupId === "production");
        const queryTime = (value) => typeof value === "string" || typeof value === "number" ? new Date(value).getTime() : NaN;
        const sinceDelta = queryTime(count.query?.since) - Date.parse(nextBoundary.since);
        const untilDelta = queryTime(count.query?.until) - Date.parse(nextBoundary.until);
        console.log("AUDIENCIAS_SMOKE DIAG_COUNT_NEXT_BOUNDARY", JSON.stringify({
          querySinceDeltaMs: Number.isFinite(sinceDelta) ? sinceDelta : null,
          queryUntilDeltaMs: Number.isFinite(untilDelta) ? untilDelta : null,
          pageviewsVsSeries: relation(count.data.pageviews, seriesSum),
          pageviewsVsEnvironment: production ? relation(count.data.pageviews, production.pageviews) : null,
          visitorsVsEnvironment: production && metric(production.visitors) && metric(count.data.visitors) ? relation(count.data.visitors, production.visitors) : null,
        }));
      } catch (error) {
        console.log(`AUDIENCIAS_SMOKE DIAG_FAILED ${error instanceof SmokeFailure ? error.code : "REQUEST_OR_RUNTIME_FAILURE"}`);
      }
    }
    check(seriesMatches, "MONTH_SERIES_MISMATCH");
    stage = "DIRECT_COUNT";
    const direct = await request(source, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }, 200, true, 15_000);
    check(metric(direct.body?.data?.pageviews) && (direct.body.data.visitors === undefined || direct.body.data.visitors === null || metric(direct.body.data.visitors)), "COUNT_CONTRACT");
    check(monthly.totals.pageviews === direct.body.data.pageviews && monthly.totals.visitors === (direct.body.data.visitors ?? null), "MONTH_TOTAL_MISMATCH");
    console.log("AUDIENCIAS_SMOKE MONTH_MATCH_OK");

    stage = "REPORT_DAY";
    const dayFilters = { from: monthFilters.to, to: monthFilters.to };
    const daily = await report(dayFilters);
    console.log("AUDIENCIAS_SMOKE DAY_OK");
    stage = "REPORT_PATH";
    const candidates = [...daily.pages.rows, ...monthly.pages.rows].filter((row) => typeof row.path === "string" && row.path.startsWith("/") && !row.path.startsWith("//") && row.path.length <= 1000 && !/[\u0000-\u0020?#]/.test(row.path));
    const sample = candidates.find((row) => row.type === "article" || /^\/\d{4}\/\d{2}\/\d{2}\//.test(row.path)) || candidates[0];
    check(sample, "PATH_SAMPLE_UNAVAILABLE");
    const exact = await report({ ...dayFilters, path: sample.path });
    check(exact.pages.rows.every((row) => row.path === sample.path), "EXACT_PATH_MISMATCH");
    const dailySample = daily.pages.rows.find((row) => row.path === sample.path);
    if (dailySample) check(exact.totals.pageviews === dailySample.pageviews && exact.totals.visitors === dailySample.visitors, "PATH_TOTAL_MISMATCH");
    console.log("AUDIENCIAS_SMOKE PATH_OK");

    stage = "LOGOUT";
    const logout = await local("/audiencias/sair", { method: "POST", headers: { ...headers, Origin: origin } });
    check(logout.body?.ok === true, "LOGOUT_CONTRACT");
    privateHeaders(logout.response);
    sessionCookie(logout.response, true);
    const signedOut = await local("/audiencias/dados", {}, 401);
    check(signedOut.body?.ok === false && signedOut.body.code === "UNAUTHORISED", "LOGOUT_ACCESS");
    privateHeaders(signedOut.response);
    console.log("AUDIENCIAS_SMOKE LOGOUT_OK");
  } finally {
    controller.abort();
    clearTimeout(deadline);
    kill("SIGTERM");
    await Promise.race([childExit, pause(1500)]);
    if (!exited) { kill("SIGKILL"); await Promise.race([childExit, pause(1500)]); }
    process.removeListener("SIGINT", interrupt);
    process.removeListener("SIGTERM", interrupt);
  }
}

if (!enabled) {
  if (required) {
    console.error("AUDIENCIAS_SMOKE FAIL CONFIG PREVIEW_REQUIRED");
    process.exitCode = 1;
  } else console.log("AUDIENCIAS_SMOKE SKIP");
} else {
  try { await smoke(); console.log("AUDIENCIAS_SMOKE PASS"); }
  catch (error) {
    // Never print exception messages, stacks, URLs, response bodies, cookies or credentials.
    const code = error instanceof SmokeFailure ? error.code : "REQUEST_OR_RUNTIME_FAILURE";
    console.error(`AUDIENCIAS_SMOKE FAIL ${stage} ${code}`);
    process.exitCode = 1;
  }
}
