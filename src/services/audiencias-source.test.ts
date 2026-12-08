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

describe("Audience source integration", () => {
  beforeEach(() => {
    jest.resetModules();
    process.env.VERCEL_ANALYTICS_TOKEN = "test-only-token-do-not-use";
    process.env.VERCEL_ANALYTICS_PROJECT_ID = "test-project";
    process.env.VERCEL_ANALYTICS_TEAM_ID = "test-team";
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    delete process.env.VERCEL_ANALYTICS_DATA_START;
  });
  afterEach(() => {
    global.fetch = originalFetch;
    delete process.env.VERCEL_ANALYTICS_TOKEN;
    delete process.env.VERCEL_ANALYTICS_PROJECT_ID;
    delete process.env.VERCEL_ANALYTICS_TEAM_ID;
  });

  test("keeps independent visitor totals, bounded rankings, source Others and private credentials", async () => {
    const fetchMock = jest.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const dimension = url.searchParams.get("by");
      let data: unknown;
      if (url.pathname.endsWith("/count")) data = { pageviews: 30, visitors: 7 };
      else if (dimension === "requestPath") data = [
        { requestPath: "/a", pageviews: 10, visitors: 7 },
        { requestPath: "/b", pageviews: 10, visitors: 7 },
        { requestPath: "Others", pageviews: 10, visitors: 7 },
      ];
      else if (dimension === "hour") data = [{ timestamp: "2026-11-01T00:00:00Z", pageviews: 30, visitors: 7 }];
      else data = [{ [dimension || "invalid"]: "example", pageviews: 30, visitors: 7 }];
      return new Response(JSON.stringify({ data }), { status: 200 });
    });
    global.fetch = fetchMock as typeof fetch;
    const { getAudienciasReport } = await import("./audiencias");
    const report = await getAudienciasReport(filters, now);
    expect(report.totals).toEqual({ pageviews: 30, visitors: 7 });
    expect(report.pages).toMatchObject({ coveredPageviews: 20, truncated: true, other: { pageviews: 10, visitors: 7 } });
    expect(report.series).toEqual([{ date: "2026-11-01", pageviews: 30, visitors: null }]);
    expect(JSON.stringify(report)).not.toContain("test-only-token-do-not-use");
    const urls = fetchMock.mock.calls.map(([url]) => new URL(String(url)));
    expect(urls.filter((url) => url.pathname.endsWith("/count"))).toHaveLength(2);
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
