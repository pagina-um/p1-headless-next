import { recordEntry } from "../registos/tipos";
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
  places: {
    id: string;
    name: string;
    level: string;
    district?: string;
    region?: string;
    subregion?: string;
    parent?: string;
    island?: string;
    first?: number;
    last?: number;
    areaKm2?: number;
    parishes?: number;
    lat?: number;
    lon?: number;
  }[];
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
export async function readDemographic(
  e: Entry,
  read: Read,
  records = false
): Promise<Datum> {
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
    const label = (key?: string) =>
      key ? (places.get(key)?.name ?? key) : null;
    const attributes: Cell[] = records
      ? [
          id,
          place.level === "concelho" && /^m\d{4}$/.test(id)
            ? id.slice(1)
            : null,
          label(place.region),
          label(place.subregion),
          label(place.island),
          label(place.parent),
          place.areaKm2 ?? null,
          place.parishes ?? null,
          place.lat ?? null,
          place.lon ?? null,
          place.first ? String(place.first) : null,
          place.last ? String(place.last) : null,
        ]
      : [];
    vs.forEach((v, i) => {
      if (records || v !== null) {
        if (v !== null && !Number.isFinite(v))
          throw Error("Invalid observation");
        rows.push([
          place.name,
          place.level,
          places.get(place.district ?? "")?.name ?? "",
          String(data.years[i]),
          v,
          ...attributes,
        ]);
      }
    });
  }
  return {
    ...(records ? recordEntry(e) : e),
    dynamic: "demografia",
    source: origin + path,
    note: [
      m.definition,
      m.breaks,
      records
        ? "Os atributos territoriais pertencem ao catálogo da edição. Não descrevem a geografia histórica de cada ano. Incluem-se os períodos sem valor explícito, identificados por um traço."
        : "",
    ]
      .filter(Boolean)
      .join(" "),
    rows,
  };
}
