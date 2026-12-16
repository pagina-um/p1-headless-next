import type { Catalogue, Datum, Entry } from "./modelo";
type Reader = <T>(slug: string, path: string, timeout?: number) => Promise<T>;
const slug = "memoria-economica-portugal";
const safe = (s: string) => /^[A-Za-z0-9_-]{1,70}$/.test(s);
export function economicEntry(e: Entry) {
  return (
    e.project === slug &&
    e.kind === "series" &&
    e.id.startsWith("bp-") &&
    safe(e.id.slice(3))
  );
}
export function priorityCatalogue(c: Catalogue): Catalogue {
  return {
    ...c,
    entries: c.entries.map((e) =>
      economicEntry(e) ? { ...e, live: "federado" } : e
    ),
  };
}
const months = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
export function normalizePeriod(value: string) {
  const t = value.trim().toLowerCase();
  const quarter = t.match(/^([1-4])\.º trimestre de (\d{4})$/);
  if (quarter) return quarter[2] + "-Q" + quarter[1];
  const month = t.match(/^([a-zç]+) de (\d{4})$/);
  if (month && months.includes(month[1]))
    return (
      month[2] + "-" + String(months.indexOf(month[1]) + 1).padStart(2, "0")
    );
  return value.replace(
    /^(\d{4})\s*([/–-])\s*(\d{4})$/,
    (_, a, sep, b) => a + (sep === "/" ? "/" : "–") + b
  );
}
export function numericRows(data: unknown): [string, number][];
export function numericRows(
  data: unknown,
  includeMissing: boolean
): [string, number | null][];
export function numericRows(
  data: unknown,
  includeMissing = false
): [string, number | null][] {
  if (!Array.isArray(data)) throw Error("Invalid series");
  const rows: [string, number | null][] = [];
  const seen = new Set<string>();
  for (const r of data) {
    if (!Array.isArray(r) || r.length < 2) throw Error("Invalid observation");
    const t = normalizePeriod(String(r[0]));
    if (!/^\d{4}(?:-Q[1-4]|-\d\d(?:-\d\d)?|[–/]\d{4})?$/.test(t) || seen.has(t))
      throw Error("Invalid period");
    seen.add(t);
    if (r[1] === null || r[2] === "n") {
      if (includeMissing) rows.push([t, null]);
      continue;
    }
    if (typeof r[1] !== "number" || !Number.isFinite(r[1]))
      throw Error("Invalid value");
    rows.push([t, r[1]]);
  }
  return rows.sort((a, b) => a[0].localeCompare(b[0]));
}
export async function readEconomic(
  e: Entry,
  read: Reader,
  includeMissing = false
): Promise<Datum> {
  if (!economicEntry(e)) throw Error("Invalid indicator");
  const id = e.id.slice(3);
  let index = await read<Record<string, string>>(
    slug,
    "/dados/mapa-series.json"
  );
  if (!Object.hasOwn(index, id))
    index = await read<Record<string, string>>(
      slug,
      "/dados/datapolis/grupos.json"
    ).catch(() => index);
  const g = Object.prototype.hasOwnProperty.call(index, id)
    ? index[id]
    : undefined;
  const groups = typeof g === "string" ? [g] : ["editorial-4", "editorial-6"];
  let series: { n: string; u: string; y: unknown } | undefined;
  for (const group of groups) {
    if (!safe(group)) throw Error("Invalid group");
    const book = await read<
      Record<string, { n: string; u: string; y: unknown }>
    >(slug, "/dados/grupo-" + group + ".json");
    if (Object.prototype.hasOwnProperty.call(book, id)) {
      if (series) throw Error("Duplicate series");
      series = book[id];
    }
  }
  if (!series || typeof series.u !== "string" || typeof series.n !== "string")
    throw Error("Missing series");
  if (e.unit && e.unit.trim() !== series.u.trim()) throw Error("Unit changed");
  return {
    ...e,
    title: series.n,
    unit: series.u,
    rows: numericRows(series.y, includeMissing),
    source:
      "https://p1-memoria-economica-portugal.pav-1969.chatgpt.site/" +
      (id.startsWith("rmmg-")
        ? "salarios.html"
        : id === "p1-divida"
          ? "tema-6.html?a=p1-divida#explorar"
          : "serie.html?id=" + encodeURIComponent(id)),
    note: "Série da edição pública consultada directamente. Valores ausentes não são zero.",
  };
}

let discoveryCache:
  | { key: string; until: number; entries: Entry[] }
  | undefined;
let discoveryJob: Promise<Entry[]> | undefined;
export async function discoverEconomic(
  c: Catalogue,
  read: Reader
): Promise<Entry[]> {
  const known = new Set(
    c.entries.filter(economicEntry).map((e) => e.id.slice(3))
  );
  const key = c.edition + "|" + known.size;
  if (discoveryCache?.key === key && Date.now() < discoveryCache.until)
    return discoveryCache.entries;
  if (discoveryJob) return discoveryJob;
  discoveryJob = (async () => {
    try {
      const map = await read<Record<string, string>>(
        slug,
        "/dados/datapolis/grupos.json",
        5000
      ).catch(() =>
        read<Record<string, string>>(slug, "/dados/mapa-series.json", 5000)
      );
      if (!map || Array.isArray(map) || typeof map !== "object")
        throw Error("Invalid economic map");
      const missing = Object.entries(map).filter(([id]) => !known.has(id));
      if (
        missing.some(
          ([id, g]) => !safe(id) || typeof g !== "string" || !safe(g)
        )
      )
        throw Error("Invalid economic map entry");
      const groups = Array.from(new Set(missing.map(([, g]) => g)));
      if (groups.length > 32)
        throw Error("Economic discovery requires source manifest");
      const out: Entry[] = [];
      let cursor = 0;
      const errors: string[] = [];
      await Promise.all(
        Array.from({ length: Math.min(4, groups.length) }, async () => {
          for (;;) {
            const group = groups[cursor++];
            if (group === undefined) return;
            try {
              const data = await read<
                Record<string, { n: string; u: string; y: unknown }>
              >(slug, "/dados/grupo-" + group + ".json", 5000);
              for (const [id, g] of missing) {
                if (g !== group) continue;
                const item = Object.prototype.hasOwnProperty.call(data, id)
                  ? data[id]
                  : undefined;
                if (
                  !item ||
                  typeof item.n !== "string" ||
                  !item.n ||
                  typeof item.u !== "string" ||
                  !Array.isArray(item.y)
                ) {
                  errors.push(id);
                  continue;
                }
                out.push({
                  project: slug,
                  id: "bp-" + id,
                  title: item.n,
                  unit: item.u,
                  kind: "series",
                  live: "federado",
                  allowed: [
                    "ultimo",
                    "minimo",
                    "maximo",
                    "comparar",
                    "diferenca",
                    "contar",
                    "listar",
                  ],
                  terms: "Banco de Portugal INE séries económicas",
                });
              }
            } catch {
              errors.push(group);
            }
          }
        })
      );
      const previous = new Map(
        (discoveryCache?.key === key ? discoveryCache.entries : [])
          .filter(
            (e) =>
              !known.has(e.id.slice(3)) &&
              Object.prototype.hasOwnProperty.call(map, e.id.slice(3))
          )
          .map((e) => [e.id, e])
      );
      for (const e of out) previous.set(e.id, e);
      const entries = Array.from(previous.values()).sort((a, b) =>
        a.id.localeCompare(b.id)
      );
      discoveryCache = {
        key,
        until: Date.now() + (errors.length ? 60000 : 900000),
        entries,
      };
      return entries;
    } catch {
      const entries = discoveryCache?.key === key ? discoveryCache.entries : [];
      discoveryCache = { key, until: Date.now() + 60000, entries };
      return entries;
    }
  })().finally(() => {
    discoveryJob = undefined;
  });
  return discoveryJob;
}
