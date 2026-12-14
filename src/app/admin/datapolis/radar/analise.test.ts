import { analyse } from "./analise";
import { defaults, type Radar } from "./modelo";
import type { Feed } from "./fontes";
import type { State } from "../estado";
const slug = "atlas-demografico";
const clock = new Date("2026-12-14T08:00:00Z");
const base = (): Radar => ({
  version: 0,
  seen: [],
  items: [],
  settings: defaults([slug]),
});
const feed = (n = 120): Feed => ({
  events: [],
  scope: "Test",
  partial: false,
  series: [
    {
      key: "one",
      label: "População",
      unit: "pessoas",
      points: [
        ["2020", 90],
        ["2021", n],
        ["2022", 100],
        ["2023", 140],
      ],
    },
  ],
});
function evidence(date: string): State {
  return {
    check: { at: clock.toISOString(), hash: "valid" },
    history: ["new", "old"].map((digest) => ({
      digest,
      proof: "valid",
      at: date + "T09:00:00Z",
      requested: date,
      action: "scheduled",
      id: digest,
      records: 100,
      sourceDate: "2023",
      outcome: "published",
    })),
  };
}
test("a recent changed edition can surface old series even with identical row counts", () => {
  const result = analyse(
    base(),
    slug,
    feed(),
    evidence("2026-12-01"),
    14,
    clock
  );
  expect(result.stories[0]).toMatchObject({
    period: "2022 a 2023",
    observed: "2026-12-01",
    basis: "edition",
  });
  expect(
    analyse(base(), slug, feed(), evidence("2026-11-30"), 14, clock).stories
  ).toHaveLength(0);
  expect(
    analyse(base(), slug, feed(), evidence("2026-12-07"), 7, clock).stories
  ).toHaveLength(0);
});
test("no news for unchanged data, refresh dates or invalid proof", () => {
  const state = evidence("2026-12-12");
  state.history[1].digest = "new";
  expect(analyse(base(), slug, feed(), state, 14, clock).stories).toHaveLength(
    0
  );
  state.check!.error = "failed";
  expect(analyse(base(), slug, feed(), state, 14, clock).stories).toHaveLength(
    0
  );
});
test("revisions to an intermediate point use real before and after values", () => {
  const r = base(),
    empty = { history: [] };
  expect(
    analyse(r, slug, feed(), empty, 14, new Date("2026-12-11T09:00:00Z"))
      .stories
  ).toHaveLength(0);
  const updated = analyse(r, slug, feed(99), empty, 14, clock);
  expect(updated.stories[0]).toMatchObject({
    kind: "Revisão retroactiva",
    period: "2021",
    basis: "comparison",
    observed: "2026-12-11",
  });
  expect(updated.stories[0].facts).toMatch(/120.*99/);
  expect(analyse(r, slug, feed(99), empty, 14, clock).stories).toHaveLength(0);
});
test("no false update after an outage of at least two weeks", () => {
  const r = base(),
    empty = { history: [] };
  analyse(r, slug, feed(), empty, 14, new Date("2026-11-30T09:00:00Z"));
  expect(analyse(r, slug, feed(100), empty, 14, clock).stories).toHaveLength(0);
});

test("a seven-day search does not hide a changed edition in a later fortnight search", () => {
  const r = base(),
    state = evidence("2026-12-05");
  expect(analyse(r, slug, feed(), state, 7, clock).stories).toHaveLength(0);
  expect(analyse(r, slug, feed(), state, 14, clock).stories).toHaveLength(1);
});
test("a statistical release is separate from the quarter it covers and respects the strict cut-off", () => {
  const f = feed();
  const code = "memoria-estatistica-portugal";
  f.series[0].points = [
    ["2024-Q1", 1],
    ["2024-Q2", 20],
    ["2025-Q1", 200],
    ["2025-Q2", 50],
  ];
  f.series[0].updated = "2026-12-01";
  const report = analyse(base(), code, f, { history: [] }, 14, clock);
  expect(report.stories[0]).toMatchObject({
    period: "2024-Q2 a 2025-Q2",
    observed: "2026-12-01",
  });
  f.series[0].updated = "2026-11-30";
  expect(
    analyse(base(), code, f, evidence("2026-12-10"), 14, clock).stories
  ).toHaveLength(0);
});
