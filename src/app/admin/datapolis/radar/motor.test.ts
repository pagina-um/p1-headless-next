import { admit, reserve, delivered, settings } from "./motor";
import { defaults, types, type Story, type Radar } from "./modelo";
import { catalog } from "../catalogo";
const slugs = Object.keys(catalog);
const sample: Story = {
  slug: "a",
  related: [],
  key: "news",
  period: "2026-10",
  edition: "v1",
  kind: "Recorde",
  scores: [16, 16, 16, 16, 16],
  headline: "News item",
  facts: "A documented change of interest to the public",
  context: "Previous comparable period",
  limits: "Rounding errors",
  next: "Request records",
  links: ["https://example.org/data"],
};
let r: Radar;
beforeEach(() => {
  r = { version: 0, settings: defaults(["a", "b"]), items: [], seen: [] };
});
const add = (change: Partial<Story> = {}) =>
  admit(r, { ...sample, ...change }, types);
test("scope and settings", () => {
  expect(slugs).toHaveLength(25);
  expect(defaults([...slugs, "corpus"]).rules.corpus).toBeUndefined();
  expect(settings(defaults(slugs), slugs)).toEqual(defaults(slugs));
  expect(() => settings({ ...r.settings, hour: 24 }, ["a", "b"])).toThrow();
  expect(() => add({ slug: "corpus" })).toThrow();
  r.settings.rules.b.alert = false;
  expect(add({ related: ["b"] })).toBe("disabled");
  r.settings.revisions = false;
  expect(add({ kind: "Supressão" })).toBe("disabled");
  r.settings.enabled = false;
  expect(add()).toBe("disabled");
});
test("proof, threshold and duplicate controls", () => {
  expect(() => add({ scores: [20, 20, 20, 9, 20] })).toThrow();
  expect(() => add({ links: ["http://example.org"] })).toThrow();
  expect(add({ scores: [10, 10, 10, 15, 12] })).toBe("below");
  add();
  expect(add({ edition: "v2" })).toBe("duplicate");
  r.items[0].reviewed = "today";
  r.items[0].stage = "Investigar";
  add({ key: "another" });
  expect(r.items[0].score).toBe(81);
});
test("draft and pitch permissions are checked again before sending", () => {
  expect(() => add({ article: "short" })).toThrow();
  add({
    article: "abc ".repeat(1200),
    short: "a".repeat(240),
    lead: "b".repeat(500),
    graphics: "Chart totals",
  });
  expect(r.items[0].article).toBeTruthy();
  r.settings.draft = false;
  r.settings.rules.a.pitch = false;
  const d = reserve(r, new Date("2026-07-14T07:00Z"));
  expect(d?.body).toContain(sample.headline);
  expect(d?.body).not.toContain("abc ");
  expect(d?.body).not.toContain(sample.next);
});
test("Lisbon digest, lock and receipt", () => {
  add();
  const t = new Date("2026-12-14T08:00Z");
  expect(reserve(r, new Date("2026-12-14T07:59Z"))).toBeNull();
  const d = reserve(r, t)!;
  expect(reserve(r, t)).toBeNull();
  expect(() => delivered(r, "other", "123")).toThrow();
  delivered(r, d.id, "123");
  expect(r.items[0].delivery).toBe("123");
  add({ key: "later" });
  expect(reserve(r, t)).toBeNull();
  expect(reserve(r, new Date("2026-12-15T08:00Z"))).toBeTruthy();
});
test("urgent mail respects suspension", () => {
  add({ scores: [18, 18, 18, 18, 18] });
  r.settings.email = false;
  expect(reserve(r)).toBeNull();
  r.settings.email = true;
  expect(reserve(r, new Date("2026-12-14T02:00Z"))?.subject).toContain(
    "prioritário"
  );
});
