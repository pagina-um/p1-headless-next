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
  expect(discover([{ slug, state }], 14, now).stories).toHaveLength(1);
});
