import { getCatalogue } from "./dados";
import { candidates } from "./pesquisar";
import { resolvePlan, Clarify } from "./resolver";
import type { Plan } from "./modelo";
const plan = (p: Partial<Plan>): Plan => ({
  project: "memoria-economica-portugal",
  id: "bp-12518303",
  op: "ultimo",
  column: -1,
  from: "",
  to: "",
  other: "",
  otherProject: "",
  filters: [],
  ...p,
});
test("all public projects, including CORPUS reports, have citable data", async () => {
  const c = await getCatalogue();
  expect(new Set(c.entries.map((x) => x.project))).toEqual(
    new Set(c.projects.map((x) => x.slug))
  );
  expect(
    c.entries.filter((x) => x.project === "memoria-economica-portugal")
  ).toHaveLength(1756);
  expect(
    candidates(c, "Em que ano caiu mais o PIB real português?").some(
      (x) => x.e.id === "bp-12518303"
    )
  ).toBe(true);
});
test("GDP minimum, explicit year, computable comparison and missing date", async () => {
  const result = await resolvePlan(plan({ op: "minimo" }));
  expect(result.highlight).toEqual(["2020"]);
  expect(result.sentence).toContain("-8,2%");
  expect(result.rows).toHaveLength(72);
  for (const [from, to] of [
    ["1800", "1810"],
    ["1930", "2020"],
  ]) {
    await expect(
      resolvePlan(plan({ from, to, op: "comparar" }))
    ).rejects.toBeInstanceOf(Clarify);
  }
  const both = await resolvePlan(
    plan({
      op: "comparar",
      other: "bp-12710856",
      otherProject: "memoria-economica-portugal",
      from: "2020",
      to: "2020",
    })
  );
  expect(both.rows[0]).toEqual(["2020", -8.205, -8.474]);
  expect(both.otherSource).toBeTruthy();
});
test("hospital ranking matches the published fourteen-day mean with explicit missing-data coverage", async () => {
  const r = await resolvePlan(
    plan({
      project: "observatorio-das-urgencias",
      id: "esperas",
      op: "maximo",
      column: 3,
    })
  );
  expect(r.rows[0][0]).toContain("Fernando Fonseca");
  expect(r.rows[0][3]).toBeCloseTo(194.57142857);
  expect(r.note).toContain("13/12/2026");
  expect(r.source).toContain("rankings");
});
test("different filters produce different counts and invalid fields cannot turn into totals", async () => {
  const base = plan({
    project: "natal-em-contas",
    id: "contratos",
    op: "contar",
  });
  const all = await resolvePlan(base),
    one = await resolvePlan({
      ...base,
      filters: [{ column: 2, value: "Viver Santarém" }],
    });
  expect(one.rows.length).toBeGreaterThan(0);
  expect(one.rows.length).toBeLessThan(all.rows.length);
  await expect(
    resolvePlan({ ...base, filters: [{ column: 6, value: "Santarém" }] })
  ).rejects.toBeInstanceOf(Clarify);
});
