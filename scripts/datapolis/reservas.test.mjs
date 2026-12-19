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
