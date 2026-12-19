import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createHash } from "node:crypto";
import { confirm } from "./confirmar-jornal.mjs";
import { catalog } from "../../src/app/admin/datapolis/catalogo.ts";
const at = new Date().toISOString(),
  commit = "a".repeat(40),
  id = "job",
  digest = "b".repeat(64),
  sourceDate = at.slice(0, 10),
  blocked = { error: "HTTP 429" };
function example(slug = "natal-em-contas") {
  const body = JSON.stringify({
    slug,
    editionEvidenceVersion: 1,
    sha256: digest,
    version: digest,
    recordCount: 24,
    editionDate: sourceDate,
    sourceReview: "not-certified-by-this-endpoint",
  });
  const hash = createHash("sha256").update(body).digest("hex");
  const s = {
    job: { id, action: "update", requested: at, started: at },
    history: [],
    served: { at, commit, hash, id },
  };
  const c = {
    action: "finish",
    slug,
    result: {
      id,
      outcome: "published",
      edition: commit,
      proof: hash,
      records: 24,
      added: 1,
      digest,
      sourceDate,
    },
    readback: { body, url: catalog[slug].probe, production: commit },
  };
  return [s, c];
}
for (const slug of ["natal-em-contas", "casos-de-politica"])
  test(slug, () => {
    const [s, c] = example(slug);
    const r = confirm(s, c, blocked);
    assert.equal(r.history[0].publicRead.commit, commit);
    assert.equal(r.check.hash, s.served.hash);
    assert.equal(r.job, undefined);
    assert.throws(() => confirm(r, c, blocked));
  });
test("Rejeita prova em falta, antiga ou de outra reserva e divergência directa", () => {
  const [s, c] = example();
  for (const seen of [
    null,
    { ...s.served, id: "outro" },
    { ...s.served, commit: "b".repeat(40) },
    { ...s.served, hash: digest },
  ])
    assert.throws(() => confirm({ ...s, served: seen }, c, blocked));
  assert.throws(() => confirm(s, c, blocked, Date.parse(at) + 300001));
  for (const check of [
    { error: "HTTP 403" },
    { hash: digest },
    { error: "HTTP 503" },
  ])
    assert.throws(() => confirm(s, c, check));
});
test("Rejeita corpo, alvo, data, contagem, assinatura e restauro inválidos", () => {
  const [s, c] = example();
  for (const diff of [
    { url: "https://example.org" },
    { body: c.readback.body + " " },
    { production: undefined },
  ])
    assert.throws(() =>
      confirm(s, { ...c, readback: { ...c.readback, ...diff } }, blocked),
    );
  for (const diff of [
    { id: "outro" },
    { sourceDate: "2010" },
    { proof: digest },
    { digest: "f".repeat(64) },
    { records: 25 },
    { outcome: "restored" },
    { outcome: "unchanged" },
  ])
    assert.throws(() =>
      confirm(s, { ...c, result: { ...c.result, ...diff } }, blocked),
    );
  assert.throws(() => confirm(s, { ...c, slug: "corpus" }, blocked));
});
