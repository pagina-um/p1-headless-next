// Reviewed, immutable operator. No mail credentials, shell inputs or public write route.
import { runnerStore } from "../../src/services/edition-driver.ts";
import { createInterface } from "node:readline";
import { catalog } from "../../src/app/admin/datapolis/catalogo.ts";
import { Store, day } from "../../src/app/admin/datapolis/estado.ts";
import { defaults, types } from "../../src/app/admin/datapolis/radar/modelo.ts";
import { access } from "../../src/app/admin/datapolis/radar/arquivo.ts";
import {
  admit,
  assess,
  completeReview,
  fresh,
  eligible,
  confirm,
  writeDraft,
  reserve,
  delivered,
} from "../../src/app/admin/datapolis/radar/motor.ts";
function evidence(state) {
  if (!state.check?.hash || state.check.error) return;
  return state.history.find(
    (x) =>
      ["published", "unchanged"].includes(x.outcome) &&
      x.proof === state.check.hash &&
      x.digest &&
      x.edition
  );
}
async function main() {
  const input = createInterface({ input: process.stdin, terminal: false });
  const [url, token, cmd] = JSON.parse(
    (await input[Symbol.asyncIterator]().next()).value
  );
  input.close();
  process.stdin.pause();
  const initial = defaults(Object.keys(catalog));
  const withRadar = (f, write = false) =>
    access(
      initial,
      (r) => {
        const result = f(r);
        if (write && result !== null) r.version++;
        return result;
      },
      write,
      runnerStore(url, token)
    );
  if (cmd.action === "rules")
    return withRadar((r) => ({
      settings: r.settings,
      scan: r.scan,
      dispatch: r.dispatch,
      topics: r.items.map((i) => [i.slug, i.key, i.period, i.stage]),
    }));
  if (cmd.action === "scan") {
    const slugs = await withRadar((r) =>
      Object.keys(catalog).filter(
        (k) => r.settings.enabled && r.settings.rules[k].alert
      )
    );
    if (!slugs.length) return [];
    const rows = await new Store(catalog, runnerStore(url, token)).read(slugs);
    return rows.map(({ slug, state }) => {
      const record = evidence(state);
      return {
        slug,
        probe: catalog[slug].probe,
        receipt: record?.id ?? null,
        digest: record?.digest,
        edition: record?.edition,
        sourceDate: record?.sourceDate,
      };
    });
  }
  if (cmd.action === "leads")
    return withRadar((r) => {
      if (!r.scan || r.scan.at !== cmd.at || !r.settings.enabled)
        throw Error("conflict");
      return r.items
        .filter(
          (x) =>
            r.settings.rules[x.slug]?.alert &&
            fresh(x.observed, new Date(), r.scan.days) &&
            !x.sent &&
            !["Publicado", "Arquivar", "Descartar"].includes(x.stage) &&
            (!cmd.slug || x.slug === cmd.slug)
        )
        .map(
          ({
            id,
            slug,
            headline,
            facts,
            context,
            links,
            observed,
            period,
            basis,
            assessment,
            requested,
          }) => ({
            id,
            slug,
            headline,
            facts,
            context,
            links,
            observed,
            period,
            basis,
            assessment,
            requested,
          })
        );
    });
  if (cmd.action === "assess")
    return withRadar((r) => {
      assess(r, cmd.id, cmd.at, cmd.assessment);
      return "assessed";
    }, true);
  if (cmd.action === "reviewed")
    return withRadar((r) => {
      if (!r.scan || r.scan.at !== cmd.at || r.scan.reviewed)
        throw Error("conflict");
      completeReview(r, cmd.at, cmd.report);
      return "reviewed";
    }, true);
  if (cmd.action === "pending")
    return withRadar((r) =>
      r.items.filter((x) => x.requested && !x.article && eligible(r, x))
    );
  if (cmd.action === "draft")
    return withRadar((r) => {
      writeDraft(r, cmd.id, cmd.requested, cmd.copy);
      return "ready";
    }, true);
  if (cmd.action === "confirm") return withRadar((r) => confirm(r, cmd.id));
  if (cmd.action === "release")
    return withRadar((r) => {
      if (
        !r.dispatch ||
        r.dispatch.id !== cmd.id ||
        cmd.confirmedUnsent !== true
      )
        throw Error("invalid");
      delete r.dispatch;
      return "released";
    }, true);
  if (cmd.action === "reserve") return withRadar((r) => reserve(r), true);
  if (cmd.action === "sent")
    return withRadar((r) => {
      delivered(r, cmd.id, cmd.message);
      return "sent";
    }, true);
  if (cmd.action === "add") {
    const story = cmd.story;
    const db = new Store(catalog, runnerStore(url, token));
    const [row] = await db.read([story.slug]);
    const receipt = evidence(row.state);
    if (
      !receipt ||
      receipt.id !== cmd.receipt ||
      receipt.edition !== story.edition ||
      receipt.digest !== cmd.digest
    )
      throw Error("evidence");
    if (story.basis) {
      const history = row.state.history;
      const i = history.findIndex(
        (x) => x.outcome === "published" && x.digest === receipt.digest
      );
      const older = history
        .slice(i + 1)
        .find(
          (x) =>
            x.digest &&
            ["published", "unchanged", "restored"].includes(x.outcome)
        );
      if (
        story.basis !== "edition" ||
        i < 0 ||
        !older ||
        older.digest === receipt.digest ||
        day(history[i].at) !== story.observed
      )
        throw Error("evidence");
    }
    return withRadar((r) => admit(r, story, types), true);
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
