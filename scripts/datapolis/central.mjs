// Run from the repository with Node 24. Input is private JSON on stdin only.
import { createInterface } from "node:readline";
import {
  Store,
  claim,
  finish,
  inspect,
  success,
} from "../../src/app/admin/datapolis/estado.ts";
import { catalog } from "../../src/app/admin/datapolis/catalogo.ts";
async function main() {
  const input = createInterface({ input: process.stdin, terminal: false });
  const [url, token, command] = JSON.parse(
    (await input[Symbol.asyncIterator]().next()).value
  );
  input.close();
  process.stdin.pause();
  const { action, slug, result } = command;
  const db = new Store(catalog, url, token);
  if (action === "list") {
    const rows = await db.read(Object.keys(catalog));
    return rows.map(({ slug, state }) => ({
      slug,
      job: state.job,
      last: state.history[0],
      verified: state.history.find(success),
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
      })
    );
    const saved = await db.change(Object.keys(checks), (s, k) =>
      s.job?.started ? null : { ...s, check: checks[k] }
    );
    return {
      checked: saved.length,
      failed: saved.filter((r) => r.state.check.error).map((r) => r.slug),
    };
  }
  db.key(slug);
  if (action === "probe") return inspect(catalog[slug].probe);
  if (action === "claim" || action === "scheduled") {
    const [row] = await db.change([slug], (s) =>
      claim(s, action === "scheduled")
    );
    if (!row) throw Error("lease");
    const s = row.state;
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
    const [row] = await db.change([slug], (s) => finish(s, result, check));
    if (!row) throw Error("lease");
    return row.state.history[0];
  }
  throw Error("command");
}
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
        "evidence",
        "changed",
        "storage",
      ].includes(e.message)
        ? e.message
        : "operation failed"
    );
    process.exitCode = 1;
  });
