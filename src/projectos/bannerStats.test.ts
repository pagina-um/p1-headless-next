import { PROJECTOS } from "./registry";
import {
  bannerEvent,
  periodKeys,
  projectFromRequest,
  rankProjects,
} from "./bannerStats";

const [first, second, third] = PROJECTOS;
const origin = "https://paginaum.pt";
function click(
  slug = first.slug,
  extra: Record<string, string> = {},
  method = "POST"
) {
  return new Request(origin + "/datapolis/barra/clique?projecto=" + slug, {
    method,
    headers: {
      origin,
      "user-agent": "Mozilla/5.0",
      "sec-fetch-site": "same-origin",
      ...extra,
    },
  });
}

it("only accepts production clicks on catalogue projects from this origin", () => {
  for (const project of PROJECTOS)
    expect(projectFromRequest(click(project.slug), "production")).toBe(
      project.slug
    );
  for (const request of [
    click("catalogo"),
    click("outro"),
    click(""),
    click(first.slug + "&projecto=" + second.slug),
    click(undefined, {}, "GET"),
    click(undefined, { origin: "https://other.invalid" }),
    click(undefined, { "sec-fetch-site": "cross-site" }),
    click(undefined, { "user-agent": "Googlebot/2.1" }),
    click(undefined, { "sec-purpose": "prefetch" }),
  ]) {
    expect(projectFromRequest(request, "production")).toBeNull();
  }
  expect(projectFromRequest(click(), "preview")).toBeNull();
});

it("ranks the entire catalogue, preserving zeros, ties and shares", () => {
  const result = rankProjects([
    [first.slug, "8", second.slug, "2"],
    { [first.slug]: 2, [third.slug]: 2, retired: 200 },
  ]);
  expect(result.total).toBe(14);
  expect(result.active).toBe(3);
  expect(result.rows).toHaveLength(PROJECTOS.length);
  expect(result.rows[0]).toMatchObject({
    project: first,
    rank: 1,
    clicks: 10,
    share: 10 / 14,
  });
  expect(result.rows.slice(1, 4).map((r) => r.rank)).toEqual([2, 2, null]);
  expect(rankProjects([[]]).rows.every((r) => !r.clicks && r.share === 0)).toBe(
    true
  );
  expect(() => rankProjects([null])).toThrow();
  expect(() => rankProjects([[first.slug, "bad"]])).toThrow();
});

it("uses Lisbon calendar dates across the summer shift and includes today once", () => {
  const now = new Date("2026-03-29T23:15:00Z");
  const week = periodKeys(7, now);
  expect(week).toHaveLength(7);
  expect(week[0]).toMatch(/2026-03-30$/);
  expect(week[6]).toMatch(/2026-03-24$/);
  expect(periodKeys(1, now)).toEqual([week[0]]);
  expect(new Set(periodKeys(30, now)).size).toBe(30);
  expect(periodKeys(0, now)).toEqual(periodKeys(0, new Date(0)));
});

it("separates old clicks from measured clicks and weights the overall rate by views", () => {
  const a = first.slug,
    b = second.slug,
    c = third.slug;
  const result = rankProjects(
    [
      {
        [a]: 50,
        [b]: 12,
        ["view:" + a]: 90,
        ["click:" + a]: 5,
        ["view:" + b]: 10,
        ["click:" + b]: 2,
        ["view:" + c]: 10,
      },
      ["view:" + a, "10", "click:" + a, "1"],
    ],
    "taxa"
  );
  expect(result).toMatchObject({
    total: 62,
    matched: 8,
    views: 120,
    rate: 8 / 120,
  });
  expect(result.rows[0]).toMatchObject({ project: second, rate: 0.2, rank: 1 });
  expect(result.rows[1]).toMatchObject({ project: first, rate: 0.06, rank: 2 });
  expect(result.rows[2]).toMatchObject({ project: third, rate: 0, rank: 3 });
  expect(result.rows[3]).toMatchObject({ rate: null, rank: null });
  expect(rankProjects([{ [a]: 13 }], "taxa").rate).toBeNull();
});
it("checks event kinds and anonymous presentation tokens", async () => {
  const original = click();
  const send = (kind: string, body: string) =>
    bannerEvent(
      new Request(original.url + "&evento=" + kind, {
        headers: original.headers,
        method: "POST",
        body,
      }),
      "production"
    );
  const token = "a".repeat(32);
  expect(await bannerEvent(original, "production")).toEqual({
    kind: "legacy",
    slug: first.slug,
  });
  for (const kind of ["click", "view"])
    expect(await send(kind, token)).toEqual({ kind, slug: first.slug, token });
  expect(await send("other", token)).toBeNull();
  expect(await send("view", "bad")).toBeNull();
});
