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
function sourceBounds(body, selected) {
  const time = (value) => typeof value === "string" || typeof value === "number" ? new Date(value).getTime() : NaN;
  check(time(body?.query?.since) === Date.parse(selected.since) && time(body?.query?.until) === Date.parse(selected.until) + 1, "SOURCE_QUERY_BOUNDS");
}
function environmentMetrics(body) {
  check(Array.isArray(body?.data), "ENVIRONMENT_CONTRACT");
  if (!body.data.length) return { pageviews: 0, visitors: 0 };
  check(body.data.length === 1 && body.data[0].environment === "production" && metric(body.data[0].pageviews) && metric(body.data[0].visitors), "ENVIRONMENT_CONTRACT");
  return body.data[0];
}
function reportContract(report, filters, compare = false) {
  check(report?.ok === true && metric(report.totals?.pageviews) && (report.totals?.visitors === null || metric(report.totals?.visitors)), "REPORT_CONTRACT");
  check(report.source?.provider === "Vercel Web Analytics" && report.source.cache === "live" && report.source.snapshotStored === false, "REPORT_NOT_LIVE");
  check(report.filters?.from === filters.from && report.filters?.to === filters.to && report.filters?.path === (filters.path || "") && report.filters?.pathMode === "exact" && report.filters?.excludeInternal === true && report.filters?.compare === compare, "REPORT_FILTERS");
  check(report.period?.timezone === "Europe/Lisbon" && report.period.from === filters.from && report.period.to === filters.to && Number.isFinite(Date.parse(report.period.since)) && Number.isFinite(Date.parse(report.period.until)), "REPORT_PERIOD");
  check(Date.parse(report.period.since) % 3_600_000 === 0 && (Date.parse(report.period.until) + 1) % 3_600_000 === 0, "INCOMPLETE_HOUR_CUTOFF");
  check(Array.isArray(report.series) && report.series.every((point) => typeof point.date === "string" && metric(point.pageviews) && point.visitors === null), "SERIES_CONTRACT");
  check(report.coverage?.seriesComplete === true && report.series.reduce((sum, point) => sum + point.pageviews, 0) === report.totals.pageviews, "SERIES_TOTAL_MISMATCH");
  for (const ranking of [report.pages, report.referrers, report.countries, report.devices]) {
    check(Array.isArray(ranking?.rows) && ranking.rows.length <= 100 && typeof ranking.truncated === "boolean" && metric(ranking.coveredPageviews), "RANKING_CONTRACT");
    check(ranking.rows.every((row) => typeof row.key === "string" && metric(row.pageviews) && (row.visitors === null || metric(row.visitors))), "ROW_CONTRACT");
    check(ranking.other === null || (metric(ranking.other?.pageviews) && (ranking.other?.visitors === null || metric(ranking.other?.visitors))), "OTHERS_CONTRACT");
    check(ranking.coveredPageviews + (ranking.other?.pageviews || 0) === report.totals.pageviews, "RANKING_TOTAL_MISMATCH");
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
    async function report(filters, compare = false) {
      const params = new URLSearchParams({ ...filters, compare: String(compare), granularity: "day", pathMode: "exact", excludeInternal: "true", limit: "100" });
      const result = await local(`/audiencias/dados?${params}`, { headers });
      privateHeaders(result.response);
      reportContract(result.body, filters, compare);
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
    const periodStart = Date.parse(monthly.period.since);
    const periodEnd = Date.parse(monthly.period.until) + 1;
    const utcDayStart = Math.ceil(periodStart / 86_400_000) * 86_400_000;
    const monthAlignedToUtc = periodStart % 86_400_000 === 0 && periodEnd % 86_400_000 === 0;
    // Count normalises to UTC days. Use a fully enclosed UTC day when the Lisbon month differs.
    const reference = monthAlignedToUtc ? monthly.period : {
      since: new Date(utcDayStart).toISOString(), until: new Date(utcDayStart + 86_400_000 - 1).toISOString(),
    };
    async function aggregate(selected, dimension) {
      const url = new URL(source);
      url.pathname = "/v1/query/web-analytics/visits/aggregate";
      url.searchParams.set("since", selected.since);
      url.searchParams.set("until", selected.until);
      url.searchParams.set("by", dimension);
      url.searchParams.set("limit", "100");
      const result = await request(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }, 200, true, 15_000);
      sourceBounds(result.body, selected);
      return result.body;
    }
    stage = "DIRECT_COUNT";
    source.searchParams.set("since", reference.since);
    source.searchParams.set("until", new Date(Date.parse(reference.until) + 1).toISOString());
    const direct = await request(source, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" } }, 200, true, 15_000);
    sourceBounds(direct.body, reference);
    check(metric(direct.body?.data?.pageviews) && metric(direct.body.data.visitors), "COUNT_CONTRACT");
    const referenceTotal = monthAlignedToUtc ? monthly.totals : environmentMetrics(await aggregate(reference, "environment"));
    check(referenceTotal.pageviews === direct.body.data.pageviews && referenceTotal.visitors === direct.body.data.visitors, "INDEPENDENT_TOTAL_MISMATCH");
    console.log(monthAlignedToUtc ? "AUDIENCIAS_SMOKE MONTH_MATCH_OK" : "AUDIENCIAS_SMOKE UTC_REFERENCE_MATCH_OK");

    stage = "SHIFTED_DAY";
    const shifted = { since: new Date(utcDayStart + 23 * 3_600_000).toISOString(), until: new Date(utcDayStart + 47 * 3_600_000 - 1).toISOString() };
    const [shiftedTotalBody, shiftedHours] = await Promise.all([aggregate(shifted, "environment"), aggregate(shifted, "hour")]);
    const shiftedTotal = environmentMetrics(shiftedTotalBody);
    check(Array.isArray(shiftedHours.data), "SHIFTED_HOURS_CONTRACT");
    const shiftedTimes = shiftedHours.data.map((row) => new Date(row.timestamp).getTime());
    check(shiftedHours.data.every((row, index) => metric(row.pageviews) && Number.isFinite(shiftedTimes[index]) && shiftedTimes[index] % 3_600_000 === 0 && shiftedTimes[index] >= Date.parse(shifted.since) && shiftedTimes[index] <= Date.parse(shifted.until)) && new Set(shiftedTimes).size === shiftedTimes.length, "SHIFTED_HOURS_BOUNDS");
    check(shiftedHours.data.reduce((sum, row) => sum + row.pageviews, 0) === shiftedTotal.pageviews, "SHIFTED_TOTAL_MISMATCH");
    console.log("AUDIENCIAS_SMOKE SHIFTED_DAY_OK");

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

    stage = "PARTIAL_CUTOFF";
    const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });
    const localDate = (instant) => {
      const fields = calendar.formatToParts(new Date(instant));
      const value = (type) => fields.find((part) => part.type === type).value;
      return `${value("year")}-${value("month")}-${value("day")}`;
    };
    const before = Date.now();
    const today = localDate(before);
    const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    const partial = await report({ from: yesterday, to: today }, true);
    const after = Date.now();
    const end = Date.parse(partial.period.until) + 1;
    check(end >= Math.floor(before / 3_600_000) * 3_600_000 && end <= Math.floor(after / 3_600_000) * 3_600_000, "PARTIAL_CUTOFF_MISMATCH");
    check(partial.period.partial || localDate(after) !== today, "PARTIAL_INDICATOR");
    check(partial.series.every((point) => point.date <= localDate(end - 1)), "UNQUERIED_DAY_IN_SERIES");
    check(partial.comparison && metric(partial.comparison.totals.pageviews) && metric(partial.comparison.totals.visitors), "COMPARISON_CONTRACT");
    if (partial.period.partial) {
      check(end - Date.parse(partial.period.since) === Date.parse(partial.comparison.period.until) + 1 - Date.parse(partial.comparison.period.since), "COMPARISON_DURATION");
    }
    console.log("AUDIENCIAS_SMOKE PARTIAL_CUTOFF_OK");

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
