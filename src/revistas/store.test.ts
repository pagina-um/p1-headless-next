jest.mock("server-only", () => ({}), { virtual: true });
import { parseMagazine, readIssuePath } from "./model";
import { getRevista, listRevistas } from "./store";
import { weeklyIssues } from "./seed";

const original = process.env;
const third = weeklyIssues.find(row => row.number === 3)!;

beforeEach(() => {
  process.env = { ...original, KV_REST_API_URL: "https://redis.example", KV_REST_API_TOKEN: "test" };
});
afterEach(() => {
  process.env = original;
  jest.restoreAllMocks();
});

test("weekly 003 uses its own cover and tracked reading link", async () => {
  jest.spyOn(global, "fetch").mockImplementation(async () => Response.json({ result: null }));
  expect(parseMagazine(third)).toMatchObject({ number: 3, pages: 117, coverUrl: "/revistas/capa-003.webp" });
  expect(readIssuePath(3)).toBe("/revistas/003/ler");
  expect(await getRevista(3)).toEqual(third);
  expect(await getRevista(3, true)).toBeUndefined();
  expect(() => parseMagazine(third, true)).toThrow();
  expect(() => parseMagazine({ ...third, number: 1 })).toThrow();
});

test("stored issues and corrections take precedence without duplicate entries", async () => {
  const second = { ...third, number: 2, coverUrl: "" };
  const correction = { ...third, headline: "Rectificação" };
  jest.spyOn(global, "fetch")
    .mockResolvedValueOnce(Response.json({ result: ["2", JSON.stringify(second), "3", JSON.stringify(correction)] }))
    .mockResolvedValueOnce(Response.json({ result: correction }));
  const rows = await listRevistas(true);
  expect(rows.map(row => row.number)).toEqual([3, 2, 1]);
  expect(rows[0]).toEqual(correction);
  expect(await getRevista(3)).toEqual(correction);
});
