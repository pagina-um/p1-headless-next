jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("next/cache", () => ({ unstable_cache: (f: unknown) => f }));
jest.mock("@/services/edition-store", () => ({ fields: jest.fn(), saveEntry: jest.fn() }));
import { fields } from "@/services/edition-store";
import { parseMagazine, readIssuePath } from "./model";
import { getRevista, listRevistas } from "./store";
import { weeklyIssues } from "./seed";

const third = weeklyIssues.find(row => row.number === 3)!;
beforeEach(() => { (fields as jest.Mock).mockReset().mockResolvedValue([[]]); });

test("weekly 003 uses its own cover and tracked reading link", async () => {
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
  (fields as jest.Mock).mockResolvedValue([[["2", JSON.stringify(second)], ["3", JSON.stringify(correction)]]]);
  const rows = await listRevistas(true);
  expect(rows.map(row => row.number)).toEqual([3, 2, 1]);
  expect(rows[0]).toEqual(correction);
  expect(await getRevista(3)).toEqual(correction);
});
