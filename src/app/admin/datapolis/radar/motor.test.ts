import {
  choose,
  confirm,
  writeDraft,
  fresh,
  admit,
  reserve,
  delivered,
  settings,
} from "./motor";
import { defaults, types, type Story, type Radar } from "./modelo";
import { catalog } from "../catalogo";
const slugs = Object.keys(catalog);
const sample: Story = {
  slug: "a",
  related: [],
  key: "news",
  period: "2026-10",
  observed: "2026-12-14",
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
  admit(r, { ...sample, ...change }, types, "2026-12-14T08:00Z");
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
const t = new Date("2026-12-14T08:00Z");
const copy = {
  article: "a".repeat(4000),
  short: "a".repeat(240),
  lead: "b".repeat(500),
  graphics: "Chart totals",
  proof: 16,
  corroboration: "Verified against independent published totals",
  links: ["https://example.net/data"],
};
function request() {
  const id = add();
  choose(r, id, true, t);
  return id;
}
test("all sources, historical comparisons, Lisbon civil days", () => {
  expect(
    Object.values(defaults(slugs).rules).every((x) => x.alert && x.draft)
  ).toBe(true);
  for (const observed of [
    "2026-11-29",
    "2026-12-15",
    "2026-11-31",
    "2026-12",
    "",
  ])
    expect(add({ observed })).toBe("expired");
  expect(add({ observed: "2026-11-30", period: "2000–2026" })).toHaveLength(64);
  expect(fresh("2026-06-30", new Date("2026-07-14T23:01Z"))).toBe(false);
  expect(fresh("2026-07-01", new Date("2026-07-14T23:01Z"))).toBe(true);
});
test("no unsolicited uploads or emails even at 100 points", () => {
  expect(() => add({ article: "injected" })).toThrow();
  const id = add({ scores: [20, 20, 20, 20, 20] });
  expect(reserve(r, t)).toBeNull();
  expect(() => writeDraft(r, id, "", copy, t)).toThrow();
  choose(r, id, true, t);
  expect(reserve(r, t)).toBeNull();
  choose(r, id, false, t);
  expect(() => writeDraft(r, id, t.toISOString(), copy, t)).toThrow();
});
test("evidence, copy limits, cancellation and expiry", () => {
  const id = request();
  const write = (d: typeof copy) => writeDraft(r, id, t.toISOString(), d, t);
  for (const changes of [
    { proof: 15 },
    { links: ["https://www.example.org/page"] },
    { article: "a".repeat(3999) },
    { article: "b".repeat(6001) },
    { article: ";".repeat(4000) },
  ])
    expect(() => write({ ...copy, ...changes })).toThrow();
  write({ ...copy, article: "a".repeat(6000) });
  choose(r, id, false, t);
  expect(reserve(r, t)).toBeNull();
  choose(r, id, true, t);
  expect(reserve(r, new Date("2026-12-29T08:00Z"))).toBeNull();
  r.settings.draft = false;
  expect(reserve(r, t)).toBeNull();
});
test("only selected topics, lock, recheck and receipt", () => {
  const id = request();
  writeDraft(r, id, t.toISOString(), copy, t);
  add({
    key: "urgent",
    headline: "Unselected story",
    scores: [19, 19, 19, 19, 19],
  });
  expect(reserve(r, new Date("2026-12-14T07:59Z"))).toBeNull();
  const d = reserve(r, t)!;
  expect(d.body).toContain(copy.article);
  expect(d.body).not.toContain("Unselected story");
  expect(confirm(r, d.id, t)).toBe(true);
  expect(confirm(r, d.id, new Date("2026-12-29T08:00Z"))).toBe(false);
  r.settings.email = false;
  expect(confirm(r, d.id, t)).toBe(false);
  r.settings.email = true;
  expect(reserve(r, t)).toBeNull();
  expect(() => choose(r, id, false, t)).toThrow();
  expect(() => delivered(r, "other", "123")).toThrow();
  delivered(r, d.id, "123");
  expect(r.items[1].delivery).toBe("123");
  expect(reserve(r, new Date("2026-12-15T08:00Z"))).toBeNull();
});
