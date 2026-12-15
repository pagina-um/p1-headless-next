// Bundle the existing public-edition readers without starting Next.js.
const esbuild = require("esbuild");
const fs = require("node:fs");
const path = require("node:path");
const out = path.resolve(process.argv[2]);
fs.mkdirSync(out, { recursive: true });
const inputs = [
  "app/admin/datapolis/radar/fontes", "app/admin/datapolis/catalogo",
  "app/projectos/natal-em-contas/archive", "app/projecto/casos-de-politica/_lib/data", "projectos/registry",
];
esbuild.buildSync({ entryPoints: inputs.map(p => "src/" + p + ".ts"), bundle: true,
  platform: "node", format: "cjs", outdir: path.join(out, "modules"), outbase: "src" });
const read = p => require(path.join(out, "modules", p + ".js"));
const save = (key, value) => fs.writeFileSync(path.join(out, key + ".json"), JSON.stringify(value));
const { inspect } = read(inputs[0]);
const { catalog } = read(inputs[1]);
const { PROJECTOS, projectoHref } = read(inputs[4]);
save("projectos", PROJECTOS.map(p => ({ slug:p.slug, title:p.title, href:projectoHref(p), src:catalog[p.slug]?.probe || null })));
save("natal", read(inputs[2]).records);
save("casos", read(inputs[3]).records);
const queue = Object.keys(catalog).filter(k => !["natal-em-contas", "casos-de-politica"].includes(k));
async function collect() {
  while (queue.length) {
    const key = queue.shift();
    const feed = await inspect(key, new Date(), AbortSignal.timeout(120000));
    if (feed.partial) throw Error("Incomplete dataset: " + key);
    save("fonte-" + key, feed);
  }
}
Promise.all(Array.from({length: 5}, collect)).catch(error => { console.error(error.message); process.exitCode = 1; });
