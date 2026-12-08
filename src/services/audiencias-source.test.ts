import type { AudienciasRow } from "@/types/audiencias";
import { getAudienciasDefaults } from "./audiencias-query";

jest.mock("./audiencias-metadata", () => ({
  enrichAudienciasPages: async (rows: AudienciasRow[]) => rows.map((row) => ({
    ...row, path: row.key, title: row.key, type: "unknown", author: null,
    categories: [], publishedAt: null, metadataSource: "unavailable",
  })),
}));

const now = new Date("2026-12-08T18:00:00Z");
const filters = { ...getAudienciasDefaults(now), from: "2026-11-01", to: "2026-11-01" };
const originalFetch = global.fetch;

function sourceBody(url: URL) {
  const dimension = url.searchParams.get("by");
  let data: unknown;
  if (dimension === "environment") data = [{ environment: "production", pageviews: 30, visitors: 7 }];
  else if (dimension === "requestPath") data = [
    { requestPath: "/a", pageviews: 10, visitors: 7 },
    { requestPath: "/b", pageviews: 10, visitors: 7 },
    { requestPath: "Others", pageviews: 10, visitors: 7 },
  ];
  else if (dimension === "hour") data = [{ timestamp: url.searchParams.get("since"), pageviews: 30, visitors: 7 }];
  else data = [{ [dimension || "invalid"]: "example", pageviews: 30, visitors: 7 }];
  return {
    data,
    query: {
      since: url.searchParams.get("since"),
      until: new Date(Date.parse(url.searchParams.get("until") || "") + 1).toISOString(),
      limit: Number(url.searchParams.get("limit")),
    },
  };
}

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200 });
}

describe("Audience source integration", () => {
  beforeEach(() => {
    jest.resetModules();
    jest.replaceProperty(process, "env", {
      NODE_ENV: "test",
      VERCEL_ANALYTICS_TOKEN: "test-only-token-do-not-use",
      VERCEL_ANALYTICS_PROJECT_ID: "test-project",
      VERCEL_ANALYTICS_TEAM_ID: "test-team",
    });
  });
  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test("keeps independent visitor totals, bounded rankings, source Others and private credentials", async () => {
    const fetchMock = jest.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      return jsonResponse(sourceBody(url));
    });
    global.fetch = fetchMock as typeof fetch;
    const { getAudienciasReport } = await import("./audiencias");
    const report = await getAudienciasReport(filters, now);
    expect(report.totals).toEqual({ pageviews: 30, visitors: 7 });
    expect(report.pages).toMatchObject({ coveredPageviews: 20, truncated: true, other: { pageviews: 10, visitors: 7 } });
    expect(report.series).toEqual([{ date: "2026-11-01", pageviews: 30, visitors: null }]);
    expect(JSON.stringify(report)).not.toContain("test-only-token-do-not-use");
    const urls = fetchMock.mock.calls.map(([url]) => new URL(String(url)));
    expect(urls.filter((url) => url.pathname.endsWith("/count"))).toHaveLength(0);
    expect(urls.filter((url) => url.searchParams.get("by") === "environment")).toHaveLength(2);
    for (const url of urls) {
      expect(url.origin).toBe("https://api.vercel.com");
      expect(url.searchParams.get("since")).toBeTruthy();
      expect(url.searchParams.get("until")).toBeTruthy();
      if (url.searchParams.has("limit")) expect(Number(url.searchParams.get("limit"))).toBeLessThanOrEqual(100);
    }
    const cached = await getAudienciasReport(filters, now);
    expect(cached.source.cache).toBe("memory");
    expect(fetchMock).toHaveBeenCalledTimes(7);
  });

  test("preserves a whole Lisbon summer day instead of rounding totals to UTC days", async () => {
    const selected = { ...filters, from: "2026-07-01", to: "2026-07-01", compare: false };
    const fetchMock = jest.fn(async (input: string | URL | Request) => jsonResponse(sourceBody(new URL(String(input)))));
    global.fetch = fetchMock as typeof fetch;
    const { getAudienciasReport } = await import("./audiencias");
    const report = await getAudienciasReport(selected, now);
    expect(report.period).toMatchObject({ since: "2026-06-30T23:00:00.000Z", until: "2026-07-01T22:59:59.999Z" });
    expect(report.coverage.seriesComplete).toBe(true);
    const total = fetchMock.mock.calls.map(([input]) => new URL(String(input))).find((url) => url.searchParams.get("by") === "environment");
    expect(total?.searchParams.get("since")).toBe(report.period.since);
    expect(total?.searchParams.get("until")).toBe(report.period.until);
    expect(report.totals.visitors).toBe(7);
  });

  test.each(["environment", "requestPath", "hour"])("rejects source rounding for the %s query instead of returning misleading totals", async (dimension) => {
    global.fetch = jest.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const body = sourceBody(url);
      if (url.searchParams.get("by") === dimension) body.query.until = url.searchParams.get("until") || "";
      return jsonResponse(body);
    }) as typeof fetch;
    const { getAudienciasReport } = await import("./audiencias");
    await expect(getAudienciasReport(filters, now)).rejects.toMatchObject({ code: "SOURCE_UNAVAILABLE" });
  });

  test("accepts empty source groups as zero only when the effective bounds are validated", async () => {
    global.fetch = jest.fn(async (input: string | URL | Request) => jsonResponse({ ...sourceBody(new URL(String(input))), data: [] })) as typeof fetch;
    const { getAudienciasReport } = await import("./audiencias");
    const report = await getAudienciasReport(filters, now);
    expect(report.totals).toEqual({ pageviews: 0, visitors: 0 });
    expect(report.coverage.seriesComplete).toBe(true);
    expect(report.series).toEqual([{ date: "2026-11-01", pageviews: 0, visitors: null }]);
  });

  test("does not treat empty data with missing effective bounds as a measured zero", async () => {
    global.fetch = jest.fn(async () => jsonResponse({ data: [] }));
    const { getAudienciasReport } = await import("./audiencias");
    await expect(getAudienciasReport(filters, now)).rejects.toMatchObject({ code: "SOURCE_UNAVAILABLE" });
  });

  test("rejects a day without completed hours as an input error before contacting the source or Redis", async () => {
    global.fetch = jest.fn();
    const { getAudienciasReport } = await import("./audiencias");
    await expect(getAudienciasReport({ ...filters, from: "2026-12-08", to: "2026-12-08" }, new Date("2026-12-08T00:30:00Z")))
      .rejects.toMatchObject({ name: "AudienciasQueryError" });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("expires the effective interval in the cache when another complete hour becomes available", async () => {
    const selected = { ...filters, from: "2026-12-08", to: "2026-12-08" };
    const fetchMock = jest.fn(async (input: string | URL | Request) => jsonResponse(sourceBody(new URL(String(input)))));
    global.fetch = fetchMock as typeof fetch;
    const { getAudienciasReport } = await import("./audiencias");
    const first = await getAudienciasReport(selected, new Date("2026-12-08T18:58:00Z"));
    const cached = await getAudienciasReport(selected, new Date("2026-12-08T18:59:00Z"));
    const next = await getAudienciasReport(selected, new Date("2026-12-08T19:01:00Z"));
    expect(first.period.until).toBe("2026-12-08T17:59:59.999Z");
    expect(cached.source.cache).toBe("memory");
    expect(next.period.until).toBe("2026-12-08T18:59:59.999Z");
    expect(next.source.cache).toBe("live");
    expect(fetchMock).toHaveBeenCalledTimes(14);
    expect(next.comparison?.period.until).toBe("2026-12-07T18:59:59.999Z");
  });

  test("uses a new snapshot namespace so totals from the old count implementation cannot be reused", async () => {
    process.env.KV_REST_API_URL = "https://redis.example.test";
    process.env.KV_REST_API_TOKEN = "test-only-redis-token";
    const commands: unknown[][] = [];
    global.fetch = jest.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = new URL(String(input));
      if (url.origin === "https://redis.example.test") {
        const command = JSON.parse(String(init?.body)) as unknown[];
        commands.push(command);
        return jsonResponse({ result: command[0] === "SET" ? "OK" : null });
      }
      return jsonResponse(sourceBody(url));
    }) as typeof fetch;
    const { getAudienciasReport } = await import("./audiencias");
    const report = await getAudienciasReport(filters, now);
    expect(report.source.snapshotStored).toBe(true);
    expect(commands.map((command) => command[0])).toEqual(["GET", "SET"]);
    for (const command of commands) expect(command[1]).toMatch(/^audiencias:v2:consulta:/);
  });

  test("reports absent setup without any upstream request", async () => {
    delete process.env.VERCEL_ANALYTICS_TOKEN;
    global.fetch = jest.fn();
    const { getAudienciasReport } = await import("./audiencias");
    await expect(getAudienciasReport(filters, now)).rejects.toMatchObject({ code: "NOT_CONFIGURED", status: 503 });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("does not expose provider error bodies or replace permission errors with timeout errors", async () => {
    global.fetch = jest.fn(async () => new Response("sensitive-provider-diagnostic", { status: 403 }));
    const { getAudienciasReport } = await import("./audiencias");
    await expect(getAudienciasReport(filters, now)).rejects.toMatchObject({ code: "SOURCE_UNAVAILABLE", status: 503 });
    try { await getAudienciasReport(filters, now); } catch (error) {
      expect(String(error)).not.toContain("sensitive-provider-diagnostic");
      expect(String(error)).not.toContain("test-only-token-do-not-use");
    }
  });
});
