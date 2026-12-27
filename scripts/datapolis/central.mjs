// Run from the repository with Node 24. Input is private JSON on stdin only.
import { runnerStore } from "../../src/services/edition-driver.ts";
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { createInterface } from "node:readline";
import {
  Store,
  claim,
  claimManual,
  finish,
  inspect,
  isManualRun,
  success,
} from "../../src/app/admin/datapolis/estado.ts";
import { catalog } from "../../src/app/admin/datapolis/catalogo.ts";
// A lost transport response after a successful CAS must not strand the job.
// Only this invocation knows its fresh marker. Never guess ownership from job.id.
// Retry reads only. A timeout does not authorise a second write.
async function reconcile(db, slug, accept, failure, wait) {
  for (const ms of [750, 1800, 3900]) {
    await wait(ms);
    let rows;
    try {
      rows = await db.read([slug]);
    } catch {
      continue;
    }
    const state = rows?.[0]?.state;
    if (state && accept(state)) return state;
    if (state?.job?.started || !state?.job) break;
  }
  throw failure;
}
export async function reserve(db, slug, scheduled, wait = pause, manualRun) {
  const marker = randomUUID();
  let id;
  let row;
  try {
    [row] = await db.change([slug], (s) => {
      const next =
        manualRun === undefined
          ? claim(s, scheduled)
          : claimManual(s, manualRun);
      id = next.job.id;
      return { ...next, leaseMarker: marker };
    });
  } catch (err) {
    if (!id) throw err;
    return reconcile(
      db,
      slug,
      (s) => s.job?.started && s.job.id === id && s.leaseMarker === marker,
      err,
      wait,
    );
  }
  if (!row) throw Error("lease");
  return row.state;
}
export async function record(db, slug, result, check, wait = pause) {
  let expected;
  let row;
  try {
    [row] = await db.change([slug], (s) => {
      const next = finish(s, result, check);
      expected = next.history[0];
      return next;
    });
  } catch (err) {
    if (!expected) throw err;
    const state = await reconcile(
      db,
      slug,
      (s) =>
        s.history.some(
          (x) =>
            x.id === expected.id &&
            x.at === expected.at &&
            x.outcome === expected.outcome &&
            x.run === expected.run &&
            x.proof === expected.proof &&
            x.digest === expected.digest &&
            x.reason === expected.reason,
        ),
      err,
      wait,
    );
    return state.history.find((x) => x.id === expected.id);
  }
  if (!row) throw Error("lease");
  return row.state.history[0];
}
export async function runCommand(db, command) {
  const { action, slug, result, run } = command;
  if (action === "list") {
    if (run !== undefined && !isManualRun(run)) throw Error("run");
    const rows = await db.read(Object.keys(catalog));
    return rows.map(({ slug, state }) => ({
      slug,
      job: state.job,
      last: state.history[0],
      verified: state.history.find(success),
      ...(run === undefined
        ? {}
        : { manualReceipt: state.history.find((r) => r.run === run) }),
    }));
  }
  if (action === "scan") {
    const remaining = Object.keys(catalog);
    const checks = {};
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        while (remaining.length) {
          const k = remaining.shift();
          checks[k] = await inspect(catalog[k].probe);
        }
      }),
    );
    const saved = await db.change(Object.keys(checks), (s, k) =>
      s.job?.started ? null : { ...s, check: checks[k] },
    );
    return {
      checked: saved.length,
      failed: saved.filter((r) => r.state.check.error).map((r) => r.slug),
    };
  }
  db.key(slug);
  if (action === "probe") return inspect(catalog[slug].probe);
  if (action === "claim" || action === "scheduled" || action === "manual") {
    if (action === "manual" && !isManualRun(run)) throw Error("run");
    const s = await reserve(
      db,
      slug,
      action === "scheduled",
      pause,
      action === "manual" ? run : undefined,
    );
    return {
      slug,
      job: s.job,
      previous: s.history.find(success),
      restore: s.history.find((r) => r.id === s.job.target),
    };
  }
  if (action === "check") {
    const check = await inspect(catalog[slug].probe);
    const [row] = await db.change([slug], (s) => ({ ...s, check }));
    if (!row) throw Error("lease");
    return check;
  }
  if (action === "finish") {
    const check = success(result)
      ? await inspect(catalog[slug].probe)
      : undefined;
    return record(db, slug, result, check);
  }
  throw Error("command");
}
async function main() {
  const input = createInterface({ input: process.stdin, terminal: false });
  const [url, token, command] = JSON.parse(
    (await input[Symbol.asyncIterator]().next()).value,
  );
  input.close();
  process.stdin.pause();
  return runCommand(new Store(catalog, runnerStore(url, token)), command);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main()
    .then((data) => console.log(JSON.stringify(data)))
    .catch((e) => {
      console.error(
        [
          "command",
          "outcome",
          "action",
          "config",
          "slug",
          "target",
          "busy",
          "lease",
          "run",
          "recorded",
          "evidence",
          "changed",
          "storage",
        ].includes(e.message)
          ? e.message
          : "operation failed",
      );
      process.exitCode = 1;
    });
