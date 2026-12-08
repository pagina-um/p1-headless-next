import {
  AudienciasQueryError, buildAudienciasFilter, comparisonPeriod, getAudienciasDefaults, hourlyChunks,
  lisbonMidnight, makeRanking, makeSeries, parseAudienciasFilters, queryPeriod,
  sourceEnvironmentMetrics, sourceMetrics, validateAudienciasSourceBounds,
} from "./audiencias-query";

const now = new Date("2026-12-08T18:00:00.000Z");

describe("Audience calendar boundaries and counting", () => {
  test("uses the previous seven complete Lisbon days by default", () => {
    expect(getAudienciasDefaults(now)).toMatchObject({ from: "2026-12-01", to: "2026-12-07", limit: 100 });
  });

  test.each([
    ["2026-03-29", "2026-03-30", 23],
    ["2026-10-25", "2026-10-26", 25],
  ])("measures the Lisbon DST day %s as %s boundary", (from, to, hours) => {
    expect((lisbonMidnight(to) - lisbonMidnight(from)) / 3_600_000).toBe(hours);
  });

  test("queries a summer date from 23:00 UTC to 22:59:59.999 UTC", () => {
    expect(queryPeriod({ from: "2026-07-01", to: "2026-07-01" }, now)).toMatchObject({
      since: "2026-06-30T23:00:00.000Z", until: "2026-07-01T22:59:59.999Z", partial: false,
    });
  });

  test.each(["2026-03-29T01:30:00.000Z", "2026-10-25T01:30:00.000Z"])("compares equal completed-hour durations across a DST change at %s", (instant) => {
    const date = instant.startsWith("2026-03") ? "2026-03-29" : "2026-10-25";
    const current = queryPeriod({ from: date, to: date }, new Date(instant));
    const previous = comparisonPeriod(current);
    expect(Date.parse(previous.until) - Date.parse(previous.since)).toBe(Date.parse(current.until) - Date.parse(current.since));
    expect(Date.parse(previous.until)).toBeGreaterThan(Date.parse(previous.since));
    expect((Date.parse(current.until) + 1) % 3_600_000).toBe(0);
  });

  test("ends a running interval at the latest complete hour", () => {
    expect(queryPeriod({ from: "2026-12-08", to: "2026-12-08" }, new Date("2026-12-08T18:27:19.456Z"))).toMatchObject({
      since: "2026-12-08T00:00:00.000Z", until: "2026-12-08T17:59:59.999Z", partial: true,
    });
  });

  test.each([
    ["2026-12-08", "2026-12-08T00:30:00.000Z"],
    ["2026-07-01", "2026-06-30T23:30:00.000Z"],
    ["2026-03-29", "2026-03-29T00:30:00.000Z"],
    ["2026-10-25", "2026-10-24T23:30:00.000Z"],
  ])("does not invent an empty current-day total before its first complete hour on %s", (date, instant) => {
    expect(() => queryPeriod({ from: date, to: date }, new Date(instant))).toThrow(AudienciasQueryError);
    expect(() => queryPeriod({ from: date, to: date }, new Date(instant))).toThrow("Ainda não há uma hora completa");
  });

  test("accepts the first completed summer hour at the exact UTC boundary", () => {
    expect(queryPeriod({ from: "2026-07-01", to: "2026-07-01" }, new Date("2026-07-01T00:00:00.000Z"))).toMatchObject({
      since: "2026-06-30T23:00:00.000Z", until: "2026-06-30T23:59:59.999Z", partial: true,
    });
  });

  test("does not append a zero for today when only previous days have completed hours", () => {
    const selected = { ...getAudienciasDefaults(now), from: "2026-12-07", to: "2026-12-08" };
    const period = queryPeriod(selected, new Date("2026-12-08T00:30:00.000Z"));
    expect(period.until).toBe("2026-12-07T23:59:59.999Z");
    expect(period.partial).toBe(true);
    expect(makeSeries([{ timestamp: "2026-12-07T23:00:00.000Z", pageviews: 3 }], selected, period).points).toEqual([
      { date: "2026-12-07", pageviews: 3, visitors: null },
    ]);
  });

  test("keeps both repeated autumn hours distinct while grouping their pageviews into one Lisbon day", () => {
    const selected = { ...getAudienciasDefaults(now), from: "2026-10-25", to: "2026-10-25", granularity: "hour" as const };
    const period = queryPeriod(selected, now);
    const rows = [
      { timestamp: "2026-10-25T00:00:00.000Z", pageviews: 4, visitors: 3 },
      { timestamp: "2026-10-25T01:00:00.000Z", pageviews: 5, visitors: 3 },
    ];
    const hourly = makeSeries(rows, selected, period);
    expect(hourly.points).toHaveLength(25);
    expect(hourly.points.filter((point) => point.pageviews > 0)).toEqual([
      { date: "2026-10-25T00:00:00.000Z", pageviews: 4, visitors: null },
      { date: "2026-10-25T01:00:00.000Z", pageviews: 5, visitors: null },
    ]);
    expect(makeSeries(rows, { ...selected, granularity: "day" }, period).points).toEqual([
      { date: "2026-10-25", pageviews: 9, visitors: null },
    ]);
  });

  test("splits long ranges into disjoint inclusive chunks below the 100-row limit", () => {
    const period = queryPeriod({ from: "2026-10-01", to: "2026-11-30" }, now);
    const chunks = hourlyChunks(period);
    expect(chunks[0].since).toBe(period.since);
    expect(chunks[chunks.length - 1].until).toBe(period.until);
    chunks.forEach((chunk, index) => {
      expect(Date.parse(chunk.until) - Date.parse(chunk.since) + 1).toBeLessThanOrEqual(96 * 3_600_000);
      if (index) expect(Date.parse(chunk.since)).toBe(Date.parse(chunks[index - 1].until) + 1);
    });
  });

  test("folds hourly pageviews into Lisbon days without summing visitors", () => {
    const filters = { ...getAudienciasDefaults(now), from: "2026-07-01", to: "2026-07-01" };
    const result = makeSeries([
      { timestamp: "2026-06-30T23:00:00Z", pageviews: 4, visitors: 3 },
      { timestamp: "2026-07-01T00:00:00Z", pageviews: 5, visitors: 3 },
    ], filters, queryPeriod(filters, now));
    expect(result).toEqual({ complete: true, points: [{ date: "2026-07-01", pageviews: 9, visitors: null }] });
  });

  test("preserves source Others and segment visitor estimates", () => {
    const ranking = makeRanking([
      { requestPath: "/a", pageviews: 10, visitors: 8 },
      { requestPath: "/b", pageviews: 9, visitors: 8 },
      { requestPath: "Others", pageviews: 6, visitors: 5 },
    ], "requestPath", 25);
    expect(ranking).toMatchObject({ truncated: true, coveredPageviews: 19, other: { pageviews: 6, visitors: 5 } });
    expect(ranking.rows.map((row) => row.visitors)).toEqual([8, 8]);
    expect(ranking).not.toHaveProperty("visitors");
  });

  test("rejects malformed or negative source counters instead of inventing zero", () => {
    for (const data of [{}, { pageviews: -1 }, { pageviews: NaN }, { pageviews: "12" }, { pageviews: 12, visitors: -1 }]) {
      expect(() => sourceMetrics(data)).toThrow();
    }
    expect(sourceMetrics({ pageviews: 0, visitors: 0 })).toEqual({ pageviews: 0, visitors: 0 });
  });
});

describe("Audience source totals and effective bounds", () => {
  const period = queryPeriod({ from: "2026-07-01", to: "2026-07-01" }, now);
  const query = { since: period.since, until: "2026-07-01T23:00:00.000Z" };

  test("accepts the exact requested summer boundaries with an exclusive source end", () => {
    expect(() => validateAudienciasSourceBounds({ query }, period)).not.toThrow();
  });

  test.each([
    {},
    { query: { ...query, until: period.until } },
    { query: { ...query, since: "2026-07-01T00:00:00.000Z" } },
    { query: { ...query, until: "2026-07-01T00:00:00.000Z" } },
    { query: { ...query, until: "invalid" } },
  ])("rejects absent or rounded effective bounds: %j", (body) => {
    expect(() => validateAudienciasSourceBounds(body, period)).toThrow();
  });

  test("takes visitors from the single production group and handles a genuinely empty result", () => {
    expect(sourceEnvironmentMetrics([{ environment: "production", pageviews: 30, visitors: 7 }])).toEqual({ pageviews: 30, visitors: 7 });
    expect(sourceEnvironmentMetrics([])).toEqual({ pageviews: 0, visitors: 0 });
  });

  test.each([
    null,
    {},
    [{ environment: "preview", pageviews: 30, visitors: 7 }],
    [{ groupId: "production", pageviews: 30, visitors: 7 }],
    [{ environment: "production", pageviews: 30, visitors: null }],
    [{ environment: "production", pageviews: 30, visitors: -1 }],
    [{ environment: "production", pageviews: 30, visitors: 7 }, { environment: "production", pageviews: 10, visitors: 4 }],
    [{ environment: "production", pageviews: 30, visitors: 7 }, { environment: "Others", pageviews: 10, visitors: 4 }],
  ])("rejects ambiguous or malformed source totals: %j", (rows) => {
    expect(() => sourceEnvironmentMetrics(rows)).toThrow();
  });
});

describe("Audience query validation", () => {
  test.each(["from=2026-02-30", "to=2027-01-01", "limit=101", "limit=500", "country=POR", "device=robot", "path=//example.test", "path=/a?token=test", "granularity=week"])("rejects invalid input %s", (value) => {
    expect(() => parseAudienciasFilters(new URLSearchParams(value), now)).toThrow();
  });
  test("escapes literal OData quotes and explicitly excludes only production internals", () => {
    const filters = parseAudienciasFilters(new URLSearchParams({ path: "/texto-d'agua", referrer: "direct" }), now);
    const filter = buildAudienciasFilter(filters);
    expect(filter).toContain("requestPath eq '/texto-d''agua'");
    expect(filter).toContain("referrerHostname eq ''");
    expect(filter).toContain("environment eq 'production'");
  });
  test("bounds hourly and annual query cost", () => {
    expect(() => parseAudienciasFilters(new URLSearchParams("from=2026-11-01&to=2026-11-30&granularity=hour"), now)).toThrow();
    expect(() => parseAudienciasFilters(new URLSearchParams("from=2025-01-01&to=2026-11-30"), now)).toThrow();
  });
});
