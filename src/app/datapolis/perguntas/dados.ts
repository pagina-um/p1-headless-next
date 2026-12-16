import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzip } from "node:zlib";
import { promisify } from "node:util";
import type { Catalogue, Datum, Entry, Cell, Plan } from "./modelo";
import { withLiveEntries, readLiveDatum } from "./live";
import { withFederatedEntries, readFederated } from "./federados";

const unpack = promisify(gunzip);
async function read<T>(name: string): Promise<T> {
  const b = await readFile(
    path.join(process.cwd(), "data", "datapolis-perguntas", name + ".json.gz")
  );
  return JSON.parse((await unpack(b)).toString("utf8")) as T;
}
let catalogue: Promise<Catalogue> | undefined;
export function getCatalogue() {
  const base = (catalogue ??= read<Catalogue>("catalogo").then(withLiveEntries).catch((error) => {
    catalogue = undefined;
    throw error;
  }));
  return base.then(withFederatedEntries);
}
const books = new Map<string, Promise<Map<string, Datum>>>();
let places: Promise<Record<string, [string, string, string]>> | undefined;
const demographic = new Map<string, Promise<Datum>>();
async function population(def: Datum): Promise<Datum> {
  const url = new URL(def.source);
  if (
    url.origin !==
      "https://atlas-demografico-pagina-um.pav-1969.chatgpt.site" ||
    !/^\/edicoes\/[a-f0-9]{64}\/dados\/indicadores\/[\w-]+\.json$/.test(
      url.pathname
    )
  )
    throw Error("Edição inválida.");
  const res = await fetch(url, {
    signal: AbortSignal.timeout(10000),
    redirect: "error",
    cache: "force-cache",
  });
  if (!res.ok) throw Error("A edição do Atlas Demográfico está indisponível.");
  const d = (await res.json()) as {
    years: number[];
    rows: Record<string, (number | null)[]>;
  };
  if (!Array.isArray(d.years) || !d.rows)
    throw Error("Quadro demográfico indisponível.");
  const names = await (places ??= read<
    Record<string, [string, string, string]>
  >("territorios").catch((e) => {
    places = undefined;
    throw e;
  }));
  const rows: Cell[][] = [];
  for (const [code, vs] of Object.entries(d.rows)) {
    const place = names[code];
    if (!place) continue;
    for (let i = 0; i < vs.length; i++)
      if (
        typeof vs[i] === "number" &&
        Number.isFinite(vs[i]) &&
        d.years[i] != null
      )
        rows.push([
          place[0],
          place[1],
          names[place[2]]?.[0] || "",
          String(d.years[i]),
          vs[i],
        ]);
  }
  return { ...def, rows };
}
export async function getDatum(entry: Entry, plan: Plan, current?: Catalogue) {
  const c = current ?? await getCatalogue();
  if (!c.projects.some((p) => p.slug === entry.project))
    throw Error("Base desconhecida.");
  if (entry.live === "federado") return readFederated(entry, plan);
  if (entry.live) return readLiveDatum(entry);
  let book = books.get(entry.project);
  if (!book) {
    book = read<Datum[]>(entry.project)
      .then((ds) => new Map(ds.map((d) => [d.id, d])))
      .catch((e) => {
        books.delete(entry.project);
        throw e;
      });
    books.set(entry.project, book);
  }
  const d = (await book).get(entry.id);
  if (!d) throw Error("Indicador desconhecido.");
  if (!d.dynamic) return d;
  let job = demographic.get(d.id);
  if (!job) {
    if (demographic.size >= 8)
      demographic.delete(demographic.keys().next().value as string);
    job = population(d).catch((e) => {
      demographic.delete(d.id);
      throw e;
    });
    demographic.set(d.id, job);
  }
  return job;
}
