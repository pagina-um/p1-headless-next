import { test } from "node:test";
import assert from "node:assert/strict";
import { current } from "../../src/app/admin/datapolis/estado.ts";
import { summary } from "../../src/app/admin/datapolis/diagnostico.ts";
const now = "2026-12-19T14:16:00Z";
const receipt = {
  id: "ok",
  at: "2026-12-19T09:32:00Z",
  requested: "2026-12-19T09:10:00Z",
  started: "2026-12-19T09:11:00Z",
  action: "scheduled",
  run: "scheduled-123",
  proof: "a".repeat(64),
  digest: "b".repeat(64),
  outcome: "published",
};
const job = {
  id: "pending",
  requested: "2026-12-19T14:12:00Z",
  action: "update",
};
function row(
  history,
  work,
  check = { at: now, hash: receipt.proof },
  at = now
) {
  const s = { history, job: work, check };
  return { ...s, current: current(s, at) };
}
test("um novo pedido não apaga a confirmação, nem ao começar", () => {
  const s = summary(
    [row([receipt], job), row([receipt], { ...job, started: now })],
    now
  );
  assert.deepEqual(s, {
    current: 2,
    automatic: 2,
    published: 2,
    running: 1,
    waiting: 1,
    oldest: job.requested,
  });
});
test("uma falha ou divergência impede certificar a edição actual, sem apagar o histórico", () => {
  const s = summary(
    [
      row([{ ...receipt, outcome: "partial", proof: undefined }, receipt]),
      row([receipt], job, { error: "HTTP 429" }),
      row([receipt], undefined, { hash: "different" }),
    ],
    now
  );
  assert.equal(s.current, 0);
  assert.equal(s.published, 3);
  assert.equal(s.automatic, 3);
});
test("pedido manual, prova anterior e deduplicação por projecto", () => {
  const manual = {
    ...receipt,
    action: "update",
    run: "manual-1",
    outcome: "unchanged",
  };
  const s = summary(
    [row([manual, receipt, receipt]), row([manual]), row([], job)],
    now
  );
  assert.equal(s.current, 2);
  assert.equal(s.automatic, 1);
  assert.equal(s.published, 1);
});
test("mudança de data em Lisboa no horário de Verão", () => {
  const at = "2026-07-14T23:00:00Z";
  const s = summary(
    [row([{ ...receipt, at: "2026-07-14T22:59:59Z" }], job, undefined, at)],
    at
  );
  assert.equal(s.current, 0);
  assert.equal(s.automatic, 0);
  assert.equal(s.published, 0);
});
