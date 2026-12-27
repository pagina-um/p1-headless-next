jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/services/edition-db", () => ({ editionDb: jest.fn() }));

import { editionDb } from "@/services/edition-db";
import { recordOpening, readStatistics, statsKey } from "./analytics-store";

const sqlite = (process as unknown as {
  getBuiltinModule: (id: string) => { DatabaseSync: new (path: string) => any }
}).getBuiltinModule("node:sqlite");
const env = process.env;
const original = global.fetch;
const redis = jest.fn();
const start = Date.parse("2026-01-01T10:00:00Z");
const day = 86400000;
let db: any;

function snapshot(count: number) {
  const values = {
    total: count, first: start, last: start + 1,
    "day:2026-01-01": count, "source:arquivo": count, "device:tablet": count,
    "window:24h": count, "window:48h": count, "window:7d": count, "window:30d": count,
  };
  return Response.json([{ result: Object.entries(values).flat().map(String) }]);
}

beforeEach(() => {
  process.env = { ...env, VERCEL_ENV: "production", KV_REST_API_URL: "https://archive.invalid", KV_REST_API_TOKEN: "test" };
  db = new sqlite.DatabaseSync(":memory:");
  (editionDb as jest.Mock).mockReset().mockImplementation(async (...queries: Parameters<typeof editionDb>) =>
    queries.map(q => db.prepare(q.sql).all(...(q.args ?? [])).map((r: object) => Object.values(r)))
  );
  redis.mockReset().mockImplementation(async () => snapshot(5));
  global.fetch = redis;
  jest.spyOn(Date, "now").mockReturnValue(start + 3 * day);
});
afterEach(() => {
  db.close();
  process.env = env;
  global.fetch = original;
  jest.restoreAllMocks();
});

test("copies all fields once, then atomically counts across the original window boundaries", async () => {
  const [before] = await readStatistics([1]);
  expect(before.total).toBe(5);
  expect(JSON.parse(redis.mock.calls[0][1].body)).toEqual([["HGETALL", statsKey(1)]]);
  await Promise.all(Array.from({ length: 10 }, (_, i) =>
    recordOpening(1, "homepage", "telemovel", new Date(start + day + i))));
  await recordOpening(1, "social", "tablet", new Date(start + 7 * day));
  const [after] = await readStatistics([1]);
  expect(after).toMatchObject({
    total: 16, first: start, last: start + 7 * day,
    sources: { arquivo: 5, homepage: 10, social: 1 },
    devices: { tablet: 6, telemovel: 10 },
    windows: { "24h": 5, "48h": 15, "7d": 15, "30d": 16 },
  });
  expect(after.daily.map(r => r.count)).toEqual([5, 10, 1]);
  expect(redis).toHaveBeenCalledTimes(1);
});

test("replaces only the legacy portion after cutover and never decreases it", async () => {
  await recordOpening(1, "homepage", "computador", new Date(start + 3 * day));
  jest.spyOn(Date, "now").mockReturnValue(start + 4 * day);
  redis.mockResolvedValueOnce(snapshot(2)).mockResolvedValueOnce(snapshot(6));
  expect((await readStatistics([1]))[0].total).toBe(6);
  expect((await readStatistics([1]))[0].total).toBe(7);
  redis.mockRejectedValue(Error("offline"));
  await recordOpening(1, "directo", "tablet", new Date(start + 5 * day));
  expect((await readStatistics([1]))[0].total).toBe(8);
  expect(redis).toHaveBeenCalledTimes(3);
  const record = db.prepare("SELECT original, archive, live FROM p1_magazine_counts_v1").get();
  expect([record.original, record.archive, record.live].map(s => JSON.parse(s).total)).toEqual([5, 6, 2]);
});

test("simultaneous initialisation and series with the same issue number stay independent", async () => {
  await Promise.all([1, 2].map(() => recordOpening(1, "directo", "tablet", new Date(start + 1), "cultura")));
  expect((await readStatistics([1], "cultura"))[0].total).toBe(7);
  expect(JSON.parse(redis.mock.calls[0][1].body)).toEqual([["HGETALL", statsKey(1, "cultura")]]);
  expect((await readStatistics([1]))[0].total).toBe(5);
});

test("new editions do not depend on Redis and keep the first clock across redirects", async () => {
  await Promise.all([1, 2, 3].map(() => recordOpening(4, "arquivo", "tablet", new Date(start))));
  await recordOpening(4, "arquivo", "tablet", new Date(start + 30 * day));
  const [a, b] = await readStatistics([4, 5]);
  expect(a).toMatchObject({ first: start, total: 4, windows: { "30d": 3 } });
  expect(b).toMatchObject({ first: null, total: 0 });
  expect(redis).not.toHaveBeenCalled();
});

test("unavailable, empty and inconsistent historical responses cannot become zero", async () => {
  for (const result of [{ error: "quota" }, { result: [] }, { result: ["total", "5"] }]) {
    redis.mockResolvedValueOnce(Response.json([result]));
    await expect(readStatistics([2])).rejects.toThrow();
  }
  expect((await readStatistics([2]))[0].total).toBe(5);
});

test("no uncertain write is replayed and previews never touch live counters", async () => {
  (editionDb as jest.Mock).mockRejectedValueOnce(Error("timeout"));
  await expect(recordOpening(1, "homepage", "telemovel")).rejects.toThrow();
  process.env.VERCEL_ENV = "preview";
  await recordOpening(1, "homepage", "telemovel");
  await expect(readStatistics([1])).rejects.toThrow();
  expect(editionDb).toHaveBeenCalledTimes(1);
  expect(redis).not.toHaveBeenCalled();
});
