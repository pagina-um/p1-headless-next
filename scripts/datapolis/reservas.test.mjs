import { test } from "node:test";
import { strict as assert } from "node:assert";
import { reserve, record } from "./central.mjs";
const seed = () => ({
  history: [],
  job: {
    action: "update",
    requested: new Date().toISOString(),
    id: "existing",
  },
});
const wait = async () => {};
function database(seed, mutate = (s) => s) {
  return {
    writes: 0,
    reads: 0,
    state: seed,
    async change(_, fn) {
      this.writes++;
      this.state = mutate(fn(this.state));
      throw Error("timeout");
    },
    async read() {
      this.reads++;
      return [{ state: this.state }];
    },
  };
}
test("Recupera a própria reserva após perda da resposta, sem repetir a escrita", async () => {
  const db = database(seed());
  const x = await reserve(db, "test", false, wait);
  assert.equal(x.job.id, "existing");
  assert(x.job.started);
  assert.equal(db.writes, 1);
  await assert.rejects(reserve(db, "test", false, wait), /busy/);
});
test("A mesma fila e hora não provam a posse de outra reserva", async () => {
  const db = database(seed(), (s) => ({ ...s, leaseMarker: "another" }));
  await assert.rejects(reserve(db, "test", false, wait), /timeout/);
  assert.equal(db.writes, 1);
});
test("Sem confirmação não avança e não volta a escrever", async () => {
  const db = database(seed(), seed);
  await assert.rejects(reserve(db, "test", false, wait), /timeout/);
  assert.equal(db.writes, 1);
  assert.equal(db.reads, 3);
});
test("Perda da resposta ao fecho, releitura do recibo original", async () => {
  const db = database({ history: [] });
  const s = await reserve(db, "test", true, wait);
  assert.equal(s.job.action, "scheduled");
  const r = await record(
    db,
    "test",
    { id: s.job.id, outcome: "partial", reason: "source" },
    undefined,
    wait,
  );
  assert.equal(r.reason, "source");
  assert.equal(db.state.history.length, 1);
  assert.equal(db.writes, 2);
});
test("Conflito de escrita ou prova em falta nunca contam como sucesso", async () => {
  await assert.rejects(
    reserve({ change: async () => [] }, "test", true, wait),
    /lease/,
  );
  const db = database(seed());
  const s = await reserve(db, "test", true, wait);
  await assert.rejects(
    record(db, "test", { id: s.job.id, outcome: "published" }, undefined, wait),
    /evidence/,
  );
  assert.equal(db.state.history.length, 0);
});

import { runCommand } from "./central.mjs";
import { Store, claimManual, finish, expire, current } from "../../src/app/admin/datapolis/estado.ts";
import { catalog } from "../../src/app/admin/datapolis/catalogo.ts";
const manual = "manual-20261226T151500Z-test";
const oldTime = "2026-12-25T09:00:00.000Z";
const slug = "quem-manda-nas-empresas";
const proof = "a".repeat(64);

test("Ordem manual cria uma actualização mesmo sem pedido ou com prova vigente", () => {
  const receipt = {
    id: "previous",
    action: "scheduled",
    requested: new Date().toISOString(),
    at: new Date().toISOString(),
    outcome: "unchanged",
    proof,
  };
  const state = { history: [receipt], check: { hash: proof } };
  assert(current(state));
  const next = claimManual(state, manual);
  assert.equal(next.job.action, "update");
  assert.equal(next.job.run, manual);
  assert(next.job.started);
  assert.deepEqual(next.history, state.history);
  assert.equal(next.check, state.check);
});
test("Pedido de actualização em espera é preservado; reposição e reserva activa bloqueiam", () => {
  const s = seed();
  const next = claimManual(s, manual);
  assert.equal(next.job.id, s.job.id);
  assert.equal(next.job.requested, s.job.requested);
  assert.throws(() => claimManual(next, manual), /busy/);
  assert.throws(() => claimManual(next, manual + "-other"), /busy/);
  assert.throws(() => claimManual({ ...s, job: { ...s.job, action: "restore", target: "x" } }, manual), /busy/);
  for (const invalid of ["scheduled-x", "manual-", "manual-abc def", "manual-" + "x".repeat(114), null]) {
    assert.throws(() => claimManual(s, invalid), /run/);
  }
});
test("O fecho liga-se à mesma ordem, incluindo falha; repetir a ordem não reabre trabalho", () => {
  const s = claimManual({ history: [] }, manual);
  const r = { id: s.job.id, outcome: "partial", reason: "source" };
  assert.throws(() => finish(s, r), /run/);
  assert.throws(() => finish(s, { ...r, run: "manual-wrong" }), /run/);
  assert.throws(() => finish(s, { ...r, id: "wrong", run: manual }), /lease/);
  const done = finish(s, { ...r, run: manual });
  assert.equal(done.history[0].action, "update");
  assert.equal(done.history[0].run, manual);
  assert.equal(done.history[0].outcome, "partial");
  assert.equal(done.job, undefined);
  assert.throws(() => claimManual(done, manual), /recorded/);
  assert(claimManual(done, manual + "-next").job.started);
});
test("Prazo expirado mantém o identificador e impede novo trabalho na mesma ordem", () => {
  const s = claimManual({ history: [] }, manual);
  const expired = expire({ ...s, job: { ...s.job, started: oldTime } });
  assert.equal(expired.history[0].run, manual);
  assert.equal(expired.history[0].reason, "expired");
  assert.throws(() => claimManual(expired, manual), /recorded/);
});
test("Resposta perdida após reserva manual é recuperada apenas pelo marcador próprio", async () => {
  const db = database({ history: [] });
  const s = await reserve(db, slug, false, wait, manual);
  assert.equal(s.job.action, "update");
  assert.equal(s.job.run, manual);
  assert.equal(db.writes, 1);
  const db2 = database({ history: [] }, (s) => ({ ...s, leaseMarker: "another" }));
  await assert.rejects(reserve(db2, slug, false, wait, manual), /timeout/);
});
test("Comandos reais sobre Store: CAS concorrente, list por ordem, fecho e prova", async (t) => {
  // Emula apenas os comandos HTTP MGET e CAS que Store usa, sem rede ou dados reais.
  const values = new Map();
  let writes = 0;
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    if (url === "https://fixture.invalid/pipeline") {
      const commands = JSON.parse(opts.body);
      return Response.json(commands.map(([op, ...a]) => {
        if (op === "MGET") return { result: a.map((k) => values.get(k) ?? null) };
        assert.equal(op, "EVAL");
        const [, count, key, previous, next] = a;
        assert.equal(count, "1");
        if ((values.get(key) || "") !== previous) return { result: 0 };
        writes++;
        values.set(key, next);
        return { result: 1 };
      }));
    }
    assert.equal(url, catalog[slug].probe);
    return Response.json({ total: 1 });
  });
  const db = new Store(catalog, "https://fixture.invalid", "fixture");
  await assert.rejects(runCommand(db, { action: "manual", slug }), /run/);
  await assert.rejects(runCommand(db, { action: "manual", slug: "corpus", run: manual }), /slug/);
  const [a, b] = await Promise.allSettled([
    runCommand(db, { action: "manual", slug, run: manual }),
    runCommand(db, { action: "manual", slug, run: manual + "-rival" }),
  ]);
  assert.equal([a, b].filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(writes, 1);
  const winner = [a, b].find((x) => x.status === "fulfilled").value.job;
  assert.equal(winner.action, "update");
  assert(winner.run.startsWith("manual-"));
  const row = (await runCommand(db, { action: "list", run: winner.run })).find((x) => x.slug === slug);
  assert.equal(row.job.id, winner.id);
  const probe = await runCommand(db, { action: "probe", slug });
  const result = {
    id: winner.id, run: winner.run, edition: "fixture-1",
    digest: "b".repeat(64), proof: probe.hash,
    records: 1, added: 1, sourceDate: "2026-12-26", outcome: "published",
  };
  await assert.rejects(runCommand(db, { action: "finish", slug, result: { ...result, proof } }), /evidence/);
  assert.equal(writes, 1);
  const receipt = await runCommand(db, { action: "finish", slug, result });
  assert.equal(receipt.run, winner.run);
  assert.equal(receipt.action, "update");
  assert.equal(writes, 2);
  const found = (await runCommand(db, { action: "list", run: winner.run })).find((x) => x.slug === slug);
  assert.deepEqual(found.manualReceipt, receipt);
  assert.equal(found.job, undefined);
  await assert.rejects(runCommand(db, { action: "manual", slug, run: winner.run }), /recorded/);
  assert.equal(writes, 2);
  const retry = await runCommand(db, { action: "manual", slug, run: manual + "-new" });
  const failed = await runCommand(db, { action: "finish", slug, result: {
    id: retry.job.id, run: retry.job.run, outcome: "partial", reason: "access",
  } });
  assert.equal(failed.reason, "access");
  assert.equal(failed.run, retry.job.run);
  const history = (await runCommand(db, { action: "list", run: winner.run })).find((x) => x.slug === slug);
  assert.deepEqual(history.verified, receipt);
  assert.deepEqual(history.manualReceipt, receipt);
  assert.equal(writes, 4);
});
