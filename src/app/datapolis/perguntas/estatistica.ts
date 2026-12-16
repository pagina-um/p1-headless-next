import { portion } from "./modelo";
import { fold, type Datum, type Entry, type Plan } from "./modelo";
import { numericRows } from "./prioritarios";

type Reader = <T>(slug: string, path: string, timeout?: number) => Promise<T>;
type Variant = { id: string; n: string; b: number };
const slug = "memoria-estatistica-portugal";
const base = "https://p1-memoria-estatistica-portugal.pav-1969.chatgpt.site";
const ops: Plan["op"][] = [
  "ultimo",
  "minimo",
  "maximo",
  "comparar",
  "diferenca",
  "contar",
  "listar",
];
export class StatisticalScope extends Error {}
export function statisticalEntries(
  index: unknown,
  additional = new Set<string>()
): Entry[] {
  if (!Array.isArray(index)) throw Error("Invalid statistics index");
  const entries: Entry[] = [];
  const seen = new Set<string>();
  for (const x of index) {
    if (
      !x ||
      (x.k !== "S" && !additional.has(x.id)) ||
      typeof x.id !== "string" ||
      !/^[A-Za-z0-9_-]{1,70}$/.test(x.id) ||
      !/^\d{2}$/.test(x.b) ||
      typeof x.n !== "string" ||
      !x.n ||
      typeof x.q !== "string" ||
      !x.q.trim()
    )
      continue;
    const id = "stat-" + x.b + "-" + x.id;
    if (seen.has(id)) throw Error("Repeated statistics indicator");
    seen.add(id);
    const unit = typeof x.u === "string" ? x.u : "";
    entries.push({
      project: slug,
      id,
      title: x.n + " (" + x.q + ")",
      unit,
      kind: "table",
      live: "federado",
      allowed: ops,
      terms: [
        x.n,
        x.q,
        typeof x.g === "string" ? x.g : "",
        "INE Eurostat séries originais",
      ].join(" "),
      columns: [
        ["Variante", "text", ""],
        ["Período", "date", ""],
        [x.n, "number", unit],
      ],
    });
  }
  return entries;
}
let cache: { until: number; entries: Entry[] } | undefined;
let pending: Promise<Entry[]> | undefined;
export async function discoverStatistics(read: Reader): Promise<Entry[]> {
  if (cache && Date.now() < cache.until) return cache.entries;
  if (pending) return pending;
  pending = (async () => {
    try {
      const [index, variants] = await Promise.all([
        read<unknown>(slug, "/dados/indice.json", 9000),
        read<string[]>(slug, "/dados/datapolis/variantes.json", 6000).catch(
          () => []
        ),
      ]);
      const entries = statisticalEntries(index, new Set(variants));
      if (!entries.length) throw Error("Empty statistics catalogue");
      cache = { until: Date.now() + 900000, entries };
    } catch {
      cache = { until: Date.now() + 60000, entries: cache?.entries ?? [] };
    }
    return cache.entries;
  })().finally(() => {
    pending = undefined;
  });
  return pending;
}
export function statisticalEntry(e: Entry) {
  return e.project === slug && /^stat-\d{2}-[A-Za-z0-9_-]{1,70}$/.test(e.id);
}
function getFilterTerms(p: Plan) {
  return p.filters.filter((f) => f.column === 0).map((f) => fold(f.value));
}
export function selectVariants(variants: Variant[], p: Plan) {
  if (
    !Array.isArray(variants) ||
    !variants.length ||
    variants.some(
      (v) =>
        !v ||
        typeof v.id !== "string" ||
        typeof v.n !== "string" ||
        !Number.isSafeInteger(v.b) ||
        v.b < 0
    ) ||
    new Set(variants.map((v) => v.id)).size !== variants.length
  )
    throw Error("Invalid variant index");
  const terms = getFilterTerms(p);
  const selected = new Map<string, Variant>();
  if (!terms.length) for (const v of variants) selected.set(v.id, v);
  for (const t of terms) {
    const exact = variants.filter((v) => fold(v.n) === t);
    const list = exact.length
      ? exact
      : variants.filter((v) => (" " + fold(v.n) + " ").includes(" " + t + " "));
    if (!list.length)
      throw new StatisticalScope("A série não identifica a variante pedida.");
    for (const v of list) selected.set(v.id, v);
  }
  const rows = Array.from(selected.values());
  if (
    !["listar", "contar"].includes(p.op) &&
    rows.length !== 1 &&
    !(p.op === "comparar" && terms.length === 2 && rows.length === 2)
  )
    throw new StatisticalScope(
      "Indica a variante exacta do indicador: território, sexo, idade ou outra categoria publicada."
    );
  return rows;
}
export async function readStatistics(
  e: Entry,
  p: Plan,
  read: Reader
): Promise<Datum> {
  if (!statisticalEntry(e) || !ops.includes(p.op))
    throw new StatisticalScope("Operação não documentada para esta série.");
  const m = e.id.match(/^stat-(\d{2})-([A-Za-z0-9_-]+)$/)!;
  const [, b, id] = m;
  const dict = await read<Record<string, unknown>>(
    slug,
    "/dados/v-" + b + ".json"
  );
  const rows: Datum["rows"] = [];
  let path = "/dados/v-" + b + ".json";
  const append = (label: string, data: unknown) => {
    for (const [t, n] of numericRows(data, !!p.window))
      rows.push([label, t, n]);
  };
  if (
    Object.prototype.hasOwnProperty.call(dict, id) &&
    Array.isArray(dict[id])
  ) {
    append("Série publicada", dict[id]);
  } else if (/^ine-\d+$/.test(id)) {
    const variants = selectVariants(
      await read<Variant[]>(slug, "/dados/var-" + id + ".json"),
      p
    );
    const blocks = portion(p, Array.from(new Set(variants.map((v) => v.b))), 6);
    // Fetch bounded batches in source order. Never return only a prefix of
    // the requested variants, even if a later file is missing or invalid.
    const batchSize = 6;
    for (let offset = 0; offset < blocks.length; offset += batchSize) {
      const files = await Promise.all(
        blocks.slice(offset, offset + batchSize).map(async (block) => ({
          block,
          data: await read<Record<string, { rows: unknown }>>(
            slug,
            "/dados/val-" + id + "-" + block + ".json"
          ),
        }))
      );
      for (const { block, data } of files)
        for (const v of variants.filter((v) => v.b === block)) {
          if (!Object.prototype.hasOwnProperty.call(data, v.id))
            throw Error("Missing published variant");
          append(v.n, data[v.id].rows);
        }
    }
    path =
      blocks.length === 1
        ? "/dados/val-" + id + "-" + blocks[0] + ".json"
        : "/dados/var-" + id + ".json";
  } else throw Error("Series unavailable");
  if (!rows.length) throw Error("Empty public series");
  const last =
    p.op === "ultimo" &&
    !p.from &&
    !p.to &&
    new Set(rows.map((r) => r[0])).size === 1
      ? rows
          .map((r) => String(r[1]))
          .sort()
          .at(-1)
      : undefined;
  return {
    ...e,
    rows: last ? rows.filter((r) => r[1] === last) : rows,
    source: base + path,
    note: "Série estatística original e variantes da edição pública, sem limite de actualização recente. Os valores ausentes não são zero.",
  };
}
