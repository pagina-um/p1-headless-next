import { discover } from "./pesquisa";
import { type State } from "../estado";
const now = new Date("2026-12-14T08:00:00Z");
const slug = "deliberacoes-erc";
const rows = [{ slug, state: { history: [] } }];
test("dated decisions, coverage and day cutoffs", () => {
  const data = {
    [slug]: [
      {
        data: "2026-12-07",
        titulo: "Decisão sobre publicidade",
        ref: "1",
        id: "a",
        sentido: ["Incumprimento verificado"],
      },
    ],
  };
  expect(discover(rows, 7, now, data).stories).toHaveLength(0);
  expect(discover(rows, 14, now, data).stories).toHaveLength(1);
  expect(discover(rows, 14, now).gaps).toEqual([slug]);
});
test("recent technical refresh does not revive historical data", () => {
  const state: State = {
    check: { hash: "ok", at: now.toISOString() },
    history: [100, 80].map((records, i) => ({
      at: now.toISOString(),
      id: String(i),
      action: "scheduled",
      requested: now.toISOString(),
      outcome: "published",
      digest: String(i),
      proof: "ok",
      sourceDate: "2020-12-10",
      records,
    })),
  };
  expect(discover([{ slug, state }], 14, now).stories).toHaveLength(0);
  state.history[0].sourceDate = "2026-12-12";
  expect(discover([{ slug, state }], 14, now).stories).toHaveLength(0);
});
test("an official classification takes precedence over a raw count above baseline", () => {
  const slug = "atlas-da-mortalidade";
  const series = (label: string, group: string, flag: boolean) => ({
    label,
    group,
    rows: [
      ["2026-12-10", [130, 100, 140, 150, flag]],
      ["2026-11-30", [200, 100, 140, 150, true]],
    ],
  });
  const result = discover([{ slug, state: { history: [] } }], 14, now, {
    [slug]: [
      series("Portugal", "national", false),
      series("Centro", "region", true),
    ],
  });
  expect(result.stories).toHaveLength(1);
  expect(result.stories[0].facts).toContain("Centro (1 em 1");
  expect(result.stories[0].facts).toContain("0 em 1");
});
test("contract discoveries use the BASE publication date", () => {
  const slug = "natal-em-contas";
  const { stories } = discover([{ slug, state: { history: [] } }], 14, now);
  expect(
    stories.some(
      (x) => x.facts.includes("16085018") && x.observed === "2026-12-09"
    )
  ).toBe(true);
  expect(
    stories.every(
      (x) => x.observed > "2026-11-30" && x.observed <= "2026-12-14"
    )
  ).toBe(true);
});
