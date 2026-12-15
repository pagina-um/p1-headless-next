import dictionary from "./dimensoes-seguranca.json";
import {
  type Cell,
  type Column,
  type Datum,
  type Entry,
  type Plan,
} from "./modelo";

const project = "atlas-da-seguranca";
type Reader = <T>(slug: string, path: string, timeout?: number) => Promise<T>;
type Info = {
  id: string;
  title: string;
  first: number;
  last: number;
  source: string;
  theme: string;
  terms: string;
  desc: string;
  n: number;
  s: number;
};
type Book = {
  dims: string[];
  labels: string[][];
  notes: string[];
  links: string[];
  s: [number[], [string, number | null, number, number][]][];
};
const schemas = new Map(
  dictionary.flatMap((d) => d.ids.map((id) => [id, d.fields] as const))
);
const prefix = "atlas-";
export const securityEntry = (e: Entry) =>
  e.project === project && e.id.startsWith(prefix);
const path = (id: string) => "/dados/" + id + ".json";
const location =
  /^(Território|Cidade|Município|Concelho|Região metropolitana)$/;
const dimensions = (fields: string[]) => {
  const names = fields.filter((t) => t !== "Unidade");
  const place = names.findIndex((t) => location.test(t));
  if (place > 0) names.unshift(...names.splice(place, 1));
  return names;
};
function schema(fields: string[]): Column[] {
  const dims = dimensions(fields);
  return [
    [dims[0], "text", ""],
    ["Ano", "date", ""],
    ["Valor", "number", ""],
    ["Unidade", "text", ""],
    ...dims.slice(1).map((t): Column => [t, "text", ""]),
    ["Nota", "text", ""],
    ["Fonte", "link", ""],
  ];
}
let state:
  | {
      expires: number;
      entries: Entry[];
      index: Map<string, Info>;
      fields: Map<string, string[]>;
    }
  | undefined;
let pending: Promise<Entry[]> | undefined;
export async function discoverSecurity(read: Reader, existing: Set<string>) {
  if (state && state.expires > Date.now()) return state.entries;
  if (pending) return pending;
  pending = (async () => {
    try {
      const list = await read<Info[]>(project, "/dados/index.json");
      if (
        !Array.isArray(list) ||
        !list.length ||
        new Set(list.map((s) => s.id)).size !== list.length
      )
        throw Error("Invalid security catalogue");
      const index = new Map<string, Info>(),
        fields = new Map(schemas),
        entries: Entry[] = [];
      for (const meta of list) {
        if (
          !/^[a-zA-Z0-9_-]{1,93}$/.test(meta.id) ||
          !meta.title ||
          !Number.isInteger(meta.n) ||
          !Number.isInteger(meta.s)
        )
          throw Error("Invalid security metadata");
        index.set(meta.id, meta);
        if (existing.has(meta.id)) continue;
        // Only a new table needs an extra request to discover its field names.
        const dims =
          fields.get(meta.id) ??
          (await read<Book>(project, path(meta.id))).dims;
        if (
          !Array.isArray(dims) ||
          !dims.includes("Unidade") ||
          dims.length > 30 ||
          dims.length < 2 ||
          new Set(dims).size !== dims.length
        )
          throw Error("Invalid dimensions");
        fields.set(meta.id, dims);
        entries.push({
          project,
          id: prefix + meta.id,
          title: meta.title,
          kind: "table",
          live: "federado",
          columns: schema(dims),
          terms: [meta.theme, meta.source, meta.terms?.slice(0, 350)].join(" "),
          first: String(meta.first),
          last: String(meta.last),
          allowed: [
            "listar",
            "ultimo",
            "contar",
            "comparar",
            "diferenca",
            "maximo",
            "minimo",
          ],
        });
      }
      state = { expires: Date.now() + 900000, index, fields, entries };
      return entries;
    } catch {
      return state?.entries ?? [];
    }
  })().finally(() => {
    pending = undefined;
  });
  return pending;
}
export async function readSecurity(
  entry: Entry,
  p: Plan,
  read: Reader,
  origin: string
): Promise<Datum> {
  const id = entry.id.slice(prefix.length),
    meta = state?.index.get(id),
    fields = state?.fields.get(id);
  if (!meta || !fields || !securityEntry(entry))
    throw Error("Unknown security table");
  const book = await read<Book>(project, path(id));
  if (
    JSON.stringify(book.dims) !== JSON.stringify(fields) ||
    book.s.length !== meta.s
  )
    throw Error("Changed security dimensions");
  const dims = dimensions(fields).map((t) => fields.indexOf(t)),
    unit = fields.indexOf("Unidade");
  const rows: Cell[][] = [];
  let n = 0;
  for (const [ids, values] of book.s) {
    const labels = ids.map((k, i) => book.labels[i][k]);
    if (
      labels.length !== fields.length ||
      !labels.every((t) => typeof t === "string")
    )
      throw Error("Invalid dimension index");
    for (const [day, v, note, link] of values) {
      const t = String(day);
      if (!/^\d{4}$/.test(t) || !(v === null || Number.isFinite(v)))
        throw Error("Invalid observation");
      if (v !== null) n++;
      if ((p.from && t < p.from) || (p.to && t > p.to)) continue;
      const url = book.links[link];
      rows.push([
        labels[dims[0]],
        t,
        v,
        labels[unit],
        ...dims.slice(1).map((i) => labels[i]),
        book.notes[note] ?? null,
        url?.startsWith("https://") ? url : null,
      ]);
    }
  }
  if (n !== meta.n) throw Error("Incomplete security table");
  return {
    ...entry,
    rows,
    source: origin + path(id),
    note: [
      meta.source,
      meta.desc,
      "Os campos em branco não equivalem a zero. Os níveis territoriais e as categorias podem sobrepor-se.",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}
