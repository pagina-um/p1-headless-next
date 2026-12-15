import type { Entry, Datum, Cell } from "./modelo";
type Read = <T>(slug: string, path: string, timeout?: number) => Promise<T>;
type Metric = {
  id: string;
  unit: string;
  label: string;
  group: string;
  definition: string;
  years: number[];
  breaks?: string;
};
type Index = {
  places: { id: string; name: string; level: string; district?: string }[];
  metrics: Metric[];
};
const project = "atlas-demografico";
const origin = "https://atlas-demografico-pagina-um.pav-1969.chatgpt.site";
let current:
  | { until: number; dir: string; index: Index; entries: Entry[] }
  | undefined;
let job: Promise<Entry[]> | undefined;
export function demographicEntries(read: Read) {
  if (current && Date.now() < current.until)
    return Promise.resolve(current.entries);
  if (job) return job;
  job = (async () => {
    try {
      const { versao } = await read<{ versao: string }>(
        project,
        "/edicao/actual.json"
      );
      if (!/^[a-f0-9]{64}$/.test(versao))
        throw Error("Invalid demographic edition");
      const dir = "/edicoes/" + versao + "/dados/";
      const index =
        current?.dir === dir
          ? current.index
          : await read<Index>(project, dir + "catalogo.json");
      if (
        !index.places.length ||
        !index.metrics.length ||
        new Set(index.metrics.map((x) => x.id)).size !== index.metrics.length
      )
        throw Error("Incomplete demographic index");
      const entries = index.metrics.map((m): Entry => {
        if (!/^[A-Za-z0-9_-]+$/.test(m.id) || !m.label)
          throw Error("Unknown indicator");
        return {
          project,
          kind: "table",
          id: "ine-" + m.id,
          title: m.label,
          terms: m.group,
          live: "federado",
          first: String(m.years?.[0] ?? ""),
          last: String(m.years?.at(-1) ?? ""),
          columns: [
            ["Território", "text", ""],
            ["Nível territorial", "text", ""],
            ["Distrito", "text", ""],
            ["Ano", "date", ""],
            [m.label, "number", m.unit],
          ],
          allowed: [
            "listar",
            "ultimo",
            "minimo",
            "maximo",
            "comparar",
            "diferenca",
            "contar",
          ],
        };
      });
      current = { dir, index, entries, until: Date.now() + 900000 };
      return entries;
    } catch {
      if (current) current.until = Date.now() + 60000;
      return current?.entries ?? [];
    }
  })().finally(() => {
    job = undefined;
  });
  return job;
}
export async function readDemographic(e: Entry, read: Read): Promise<Datum> {
  const snapshot = current;
  const m = snapshot?.index.metrics.find((v) => "ine-" + v.id === e.id);
  if (!snapshot || !m) throw Error("Demographic edition unavailable");
  const path = snapshot.dir + "indicadores/" + m.id + ".json";
  const data = await read<{
    years: number[];
    rows: Record<string, (number | null)[]>;
  }>(project, path);
  const places = new Map(snapshot.index.places.map((p) => [p.id, p]));
  const rows: Cell[][] = [];
  for (const [id, vs] of Object.entries(data.rows)) {
    const place = places.get(id);
    if (!place || vs.length !== data.years.length)
      throw Error("Incomplete territorial series");
    vs.forEach((v, i) => {
      if (v !== null) {
        if (!Number.isFinite(v)) throw Error("Invalid observation");
        rows.push([
          place.name,
          place.level,
          places.get(place.district ?? "")?.name ?? "",
          String(data.years[i]),
          v,
        ]);
      }
    });
  }
  return {
    ...e,
    dynamic: "demografia",
    source: origin + path,
    note: [m.definition, m.breaks].filter(Boolean).join(" "),
    rows,
  };
}
