import { diagnosis, scheduled, matches } from "./diagnostico";
import type { Receipt } from "./estado";
const t = new Date().toISOString();
const r: Receipt = {
  id: "x",
  action: "scheduled",
  run: "task1",
  requested: t,
  started: t,
  at: t,
  digest: "b".repeat(64),
  proof: "c".repeat(64),
  outcome: "unchanged",
};
test("No manual action or partial receipt counts as scheduled", () => {
  expect(scheduled(r)).toBe(true);
  expect(scheduled({ ...r, run: "manual-x" })).toBe(false);
  expect(scheduled({ ...r, action: "update" })).toBe(false);
  expect(scheduled({ ...r, outcome: "partial" })).toBe(false);
  expect(scheduled({ ...r, proof: undefined })).toBe(false);
});
test("Separates source, export, reconciliation, readback and technical failures", () => {
  const group = (slug: string, reason: string) =>
    diagnosis(slug, { history: [{ ...r, outcome: "partial", reason }] })?.group;
  expect(
    new Set([
      group("caderno-parlamentar", "source"),
      group("atlas-dos-internamentos", "source"),
      group("atlas-associacoes-ambiente", "validation"),
      group("sad-em-contas", "validation"),
      group("natal-em-contas", "readback"),
      group("a", "expired"),
    ]).size
  ).toBe(6);
  expect(group("a", "cancelled")).toBeUndefined();
  expect(
    diagnosis("a", { history: [r], check: { at: t, error: "HTTP 429" } })?.group
  ).toBe("Publicação por confirmar");
});
test("Public comparison rejects wrong, empty or changed editions", () => {
  const m = {
    slug: "natal-em-contas",
    sha256: r.digest,
    version: r.digest,
    editionEvidenceVersion: 1,
    recordCount: 5,
  };
  expect(matches(m, m, m.slug)).toBe(true);
  expect(matches(m, m, "casos-de-politica")).toBe(false);
  expect(matches(m, { ...m, recordCount: 4 }, m.slug)).toBe(false);
  expect(
    matches({ ...m, recordCount: 0 }, { ...m, recordCount: 0 }, m.slug)
  ).toBe(false);
});
