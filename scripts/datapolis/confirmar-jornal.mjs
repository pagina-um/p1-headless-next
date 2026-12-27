// Complemento exclusivo de central.mjs para duas edições nativas.
// Exige prova recente do servidor E releitura pública contemporânea no navegador.
import { runnerStore } from "../../src/services/edition-driver.ts";
import { createHash } from "node:crypto";
import { createInterface } from "node:readline";
import { pathToFileURL } from "node:url";
import {
  Store,
  finish,
  inspect,
} from "../../src/app/admin/datapolis/estado.ts";
import { catalog } from "../../src/app/admin/datapolis/catalogo.ts";

const native = ["natal-em-contas", "casos-de-politica"];
function requireProof(ok) {
  if (!ok) throw Error("evidence");
}
export function confirm(s, command, direct, now = Date.now()) {
  const { slug, result: r, readback: b } = command;
  requireProof(
    native.includes(slug) &&
      command.action === "finish" &&
      r?.id &&
      r.id === s.job?.id &&
      s.job.started &&
      ["scheduled", "update"].includes(s.job.action) &&
      ["unchanged", "published"].includes(r.outcome),
  );
  const seen = s.served;
  const hash = createHash("sha256").update(b.body).digest("hex");
  const x = JSON.parse(b.body);
  requireProof(
    b.url === catalog[slug].probe &&
      seen?.id === s.job.id &&
      seen.commit === b.production &&
      /^[a-f0-9]{40}$/.test(b.production) &&
      seen.at >= s.job.started &&
      Date.parse(seen.at) <= now &&
      now - Date.parse(seen.at) < 300000 &&
      seen.hash === hash &&
      hash === r.proof &&
      x.slug === slug &&
      x.editionEvidenceVersion === 1 &&
      x.sha256 === x.version &&
      x.version === r.digest &&
      x.recordCount === r.records &&
      x.editionDate === r.sourceDate &&
      x.sourceReview === "not-certified-by-this-endpoint",
  );
  requireProof(
    direct?.hash === hash || (!direct?.hash && direct?.error === "HTTP 429"),
  );
  const state = finish(s, r, { at: seen.at, hash });
  state.history[0].publicRead = {
    at: seen.at,
    commit: seen.commit,
    method: "production+browser",
  };
  return state;
}
async function main() {
  const lines = createInterface({ input: process.stdin, terminal: false });
  const [url, token, command] = JSON.parse(
    (await lines[Symbol.asyncIterator]().next()).value,
  );
  lines.close();
  process.stdin.pause();
  const { slug } = command;
  requireProof(native.includes(slug));
  const db = new Store(catalog, runnerStore(url, token));
  const direct = await inspect(catalog[slug].probe);
  const [row] = await db.change([slug], (s) => confirm(s, command, direct));
  if (!row) throw Error("lease");
  return row.state.history[0];
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main()
    .then((r) => console.log(JSON.stringify(r)))
    .catch(() => {
      console.error("evidence-or-lease");
      process.exitCode = 1;
    });
