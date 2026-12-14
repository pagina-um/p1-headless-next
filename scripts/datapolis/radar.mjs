// Reviewed, immutable operator. No mail credentials, shell inputs or public write route.
import { createInterface } from "node:readline";
import { catalog } from "../../src/app/admin/datapolis/catalogo.ts";
import { Store } from "../../src/app/admin/datapolis/estado.ts";
import { defaults, types } from "../../src/app/admin/datapolis/radar/modelo.ts";
import { access } from "../../src/app/admin/datapolis/radar/arquivo.ts";
import {
  admit,
  reserve,
  delivered,
} from "../../src/app/admin/datapolis/radar/motor.ts";
async function main() {
  const input = createInterface({ input: process.stdin, terminal: false });
  const [url, token, cmd] = JSON.parse(
    (await input[Symbol.asyncIterator]().next()).value
  );
  input.close();
  process.stdin.pause();
  const initial = defaults(Object.keys(catalog));
  const use = (f, write = false) => access(initial, f, write, url, token);
  if (cmd.action === "rules")
    return use((r) => ({
      settings: r.settings,
      dispatch: r.dispatch,
      topics: r.items.map((i) => [i.slug, i.key, i.period, i.stage]),
    }));
  if (cmd.action === "release")
    return use((r) => {
      if (
        !r.dispatch ||
        r.dispatch.id !== cmd.id ||
        cmd.confirmedUnsent !== true
      )
        throw Error("invalid");
      delete r.dispatch;
      return "released";
    }, true);
  if (cmd.action === "reserve") return use((r) => reserve(r), true);
  if (cmd.action === "sent")
    return use((r) => {
      delivered(r, cmd.id, cmd.message);
      return "sent";
    }, true);
  if (cmd.action === "add") {
    const story = cmd.story;
    const db = new Store(catalog, url, token);
    const [row] = await db.read([story.slug]);
    const receipt = row.state.history.find(
      (x) =>
        x.id === cmd.receipt &&
        x.outcome === "published" &&
        x.edition === story.edition &&
        x.digest === cmd.digest
    );
    if (!receipt || !receipt.proof || receipt.proof !== row.state.check?.hash)
      throw Error("evidence");
    return use((r) => admit(r, story, types), true);
  }
  throw Error("invalid");
}
main()
  .then((data) => console.log(JSON.stringify(data)))
  .catch((e) => {
    console.error(
      ["config", "invalid", "storage", "conflict", "full", "evidence"].includes(
        e.message
      )
        ? e.message
        : "operation failed"
    );
    process.exitCode = 1;
  });
