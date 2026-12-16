import { fold, type Datum, type Entry, type Plan } from "./modelo";

const slug = "atlas-dos-internamentos";
const base = "https://atlas-dos-internamentos.pav-1969.chatgpt.site";
type Meta = { width: number; years: number[]; units: unknown[] };
type ReadJSON = <T>(slug: string, path: string, timeout?: number) => Promise<T>;
type ReadBytes = (slug: string, path: string) => Promise<Buffer>;

export const admissionEntries: Entry[] = [
  {
    project: slug,
    id: "episodios-anuais-directos",
    title: "Episódios de internamento por ano, todas as unidades do Atlas",
    kind: "series",
    unit: "episódios",
    live: "federado",
    terms:
      "internamentos hospitalizações episódios hospitalares SNS total nacional",
    allowed: [
      "ultimo",
      "minimo",
      "maximo",
      "comparar",
      "diferenca",
      "contar",
      "listar",
      "somar",
    ],
  },
];

export function admissionEntry(e: Entry) {
  return (
    e.project === slug &&
    (admissionEntries.some((a) => a.id === e.id) ||
      (e.kind === "series" &&
        fold(e.title) === "internamentos em todas as unidades"))
  );
}

// The first aggregate in ATL1 block zero is documented in radar/fontes.ts.
// Do not interpret undocumented diagnosis blocks or patient keys as episodes.
export function decodeAdmissionEpisodes(
  meta: Meta,
  block: Buffer
): [string, number][] {
  if (
    !meta ||
    !Number.isSafeInteger(meta.width) ||
    meta.width < 1 ||
    !Array.isArray(meta.years) ||
    !meta.years.length ||
    meta.years.some((y) => !Number.isSafeInteger(y) || y < 1900 || y > 2100) ||
    new Set(meta.years).size !== meta.years.length ||
    !Array.isArray(meta.units) ||
    !meta.units.length ||
    block.length < 20 ||
    block.toString("ascii", 0, 4) !== "ATL1" ||
    block.readUInt32LE(4) !== 0
  )
    throw Error("Invalid admissions aggregate");
  const n = block.readUInt32LE(8),
    offset = 12 + 4 * (meta.width + 1),
    values = offset + 2 * (n + (n % 2));
  if (!Number.isSafeInteger(values) || values + 4 * n > block.length)
    throw Error("Incomplete admissions block");
  const start = block.readUInt32LE(12),
    end = block.readUInt32LE(16);
  if (start > end || end > n) throw Error("Invalid admissions offsets");
  const national = meta.units.findIndex(
    (u) =>
      Array.isArray(u) &&
      typeof u[0] === "string" &&
      fold(u[0]) === "todas as unidades"
  );
  if (
    national < 0 ||
    meta.units.filter(
      (u) =>
        Array.isArray(u) &&
        typeof u[0] === "string" &&
        fold(u[0]) === "todas as unidades"
    ).length !== 1
  )
    throw Error("National aggregate not identified");
  const total = new Map<number, number>(),
    seen = new Set<number>();
  for (let i = start; i < end; i++) {
    const key = block.readUInt16LE(offset + 2 * i);
    if (key >= meta.years.length * meta.units.length) continue;
    if (seen.has(key)) throw Error("Duplicate admissions cell");
    seen.add(key);
    // The source publishes the national aggregate AND individual units. Never sum both.
    if (Math.floor(key / meta.years.length) !== national) continue;
    const y = meta.years[key % meta.years.length];
    const v = block.readUInt32LE(values + 4 * i);
    if (!Number.isSafeInteger(v)) throw Error("Invalid admissions total");
    total.set(y, v);
  }
  if (total.size !== meta.years.length)
    throw Error("Incomplete national admissions aggregate");
  return Array.from(total, ([y, n]): [string, number] => [String(y), n]).sort(
    (a, b) => a[0].localeCompare(b[0])
  );
}
export async function readAdmissions(
  e: Entry,
  p: Plan,
  read: ReadJSON,
  bytes: ReadBytes
): Promise<Datum> {
  if (!admissionEntry(e) || !e.allowed?.includes(p.op) || p.filters.length)
    throw Error("Unsupported admissions query");
  const meta = await read<Meta>(slug, "/dados/indice.json");
  const rows = decodeAdmissionEpisodes(
    meta,
    await bytes(slug, "/dados/b0.atlas")
  );
  return {
    ...e,
    rows,
    source: base + "/dados/b0.atlas",
    note: "Episódios anuais de todas as unidades do Atlas dos Internamentos. Cada episódio entra uma vez no total. Para consultar pessoas, diagnósticos ou hospitais, escolha o quadro por diagnóstico e unidade.",
  };
}

type AtlasMeta = Omit<Meta, "units"> & {
  root: number;
  special: Record<string, number>;
  chunkCount: number;
  units: [string, string][];
};
type Code = [string, string, string, string, string, number, number, number];
export class HospitalScope extends Error {}
export const clinicalEntry: Entry = {
  project: slug,
  id: "diagnosticos-unidades",
  kind: "table",
  live: "federado",
  title: "Internamentos e internados por diagnóstico, ano de alta e unidade",
  terms:
    "ICD-9 ICD-10 categoria código hospital ULS pessoas doentes distintos diagnóstico principal secundário validade estatística",
  columns: [
    ["Unidade", "text", ""],
    ["Ano", "date", ""],
    ["Diagnóstico", "text", ""],
    ["Revisão", "text", ""],
    ["Posição", "text", ""],
    ["Universo", "text", ""],
    ["Internamentos", "number", "episódios"],
    ["Internados identificados", "number", "pessoas"],
    ["Sem identificador", "number", "episódios"],
  ],
  allowed: ["ultimo", "comparar", "diferenca", "maximo", "minimo", "listar"],
};
// The public ATL1 reader stores twelve column-major planes. Unit zero is
// the precomputed national aggregate. A missing unit or revision is never zero.
function blockReader(meta: AtlasMeta, b: Buffer, block: number) {
  const n = b.readUInt32LE(8),
    start = 12 + 4 * (meta.width + 1),
    data = start + 2 * (n + (n % 2));
  if (
    b.toString("ascii", 0, 4) !== "ATL1" ||
    b.readUInt32LE(4) !== block * meta.width ||
    data + 48 * n !== b.length ||
    b.readUInt32LE(12) !== 0 ||
    b.readUInt32LE(start - 4) !== n
  )
    throw Error("Invalid ATL1 partition");
  return (id: number, key: number, anyPosition: boolean, valid: boolean) => {
    const i = id - block * meta.width;
    if (!Number.isInteger(i) || i < 0 || i >= meta.width)
      throw Error("Invalid diagnosis");
    const a = b.readUInt32LE(12 + i * 4),
      z = b.readUInt32LE(16 + i * 4);
    if (z > n || a > z) throw Error("Invalid ATL1 index");
    let l = a,
      h = z;
    while (l < h) {
      const mid = (l + h) >>> 1;
      if (b.readUInt16LE(start + 2 * mid) < key) l = mid + 1;
      else h = mid;
    }
    if (l === z || b.readUInt16LE(start + l * 2) !== key) return [0, 0, 0];
    const v = (j: number) =>
      b.readUInt32LE(data + 4 * (l + n * (j + (anyPosition ? 6 : 0))));
    const episodes = v(0) - (valid ? v(3) : 0),
      people = episodes - v(valid ? 4 : 1),
      missing = v(valid ? 5 : 2);
    if (people < 0 || missing > episodes || people > episodes)
      throw Error("Inconsistent ATL1 aggregate");
    return [episodes, people, missing];
  };
}
export async function readClinical(
  p: Plan,
  read: ReadJSON,
  bytes: ReadBytes
): Promise<Datum> {
  if (
    !clinicalEntry.allowed?.includes(p.op) ||
    p.filters.some((f) => ![0, 2, 3, 4, 5].includes(f.column)) ||
    (![6, 7, 8].includes(p.column) && p.op !== "listar")
  )
    throw new HospitalScope(
      "Indica episódios, internados identificados ou episódios sem identificador. Os doentes de anos ou unidades diferentes não podem ser somados."
    );
  const meta = await read<AtlasMeta>(slug, "/dados/indice.json");
  if (
    !Number.isSafeInteger(meta.width) ||
    meta.width <= 0 ||
    meta.root !== 0 ||
    !Array.isArray(meta.years) ||
    !meta.years.every(
      (y, i) => Number.isInteger(y) && (!i || y === meta.years[i - 1] + 1)
    ) ||
    !Array.isArray(meta.units) ||
    fold(String(meta.units[0][0])) !== "todas as unidades"
  )
    throw Error("Invalid Atlas schema");
  if (p.window) {
    const codes: Code[] = JSON.parse(
      (await bytes(slug, "/dados/catalogo.atlas")).toString("utf8")
    );
    if (
      !Array.isArray(codes) ||
      Math.ceil(codes.length / meta.width) !== meta.chunkCount
    )
      throw Error("Invalid diagnosis catalogue");
    const q = p.filters.find((f) => f.column === 2)?.value;
    const blocks = Array.from(
      new Set(
        codes.flatMap((c, i) =>
          !q || fold(c[2] + " " + c[3]).includes(fold(q))
            ? [Math.floor(i / meta.width)]
            : []
        )
      )
    );
    const block = blocks[Math.floor(p.window.index / 4)];
    if (block == null)
      throw new HospitalScope("Não encontrei esse diagnóstico no catálogo.");
    p.window.total = 4 * blocks.length;
    const path = "/dados/b" + block + ".atlas",
      b = await bytes(slug, path);
    const get = blockReader(meta, b, block),
      start = 12 + 4 * (meta.width + 1);
    const any = p.window.index % 4 >= 2,
      valid = !!(p.window.index % 2);
    const position = any ? "D1–D10" : "D1",
      universe = valid ? "Com validade estatística" : "Todos";
    const rows: Datum["rows"] = [];
    p.window.label = "Bloco " + block + " · " + position + " · " + universe;
    for (let i = 0; i < meta.width; i++) {
      const id = block * meta.width + i,
        c = codes[id];
      if (!c) break;
      const name = [c[2], c[3]].filter(Boolean).join(" · ");
      const first = b.readUInt32LE(12 + i * 4),
        end = b.readUInt32LE(16 + i * 4);
      if (first > end || end > b.readUInt32LE(8))
        throw Error("Invalid Atlas interval");
      let previous = -1;
      for (let j = first; j < end; j++) {
        const key = b.readUInt16LE(start + 2 * j),
          u = Math.floor(key / meta.years.length);
        if (!meta.units[u] || previous >= key)
          throw Error("Unknown hospital or duplicate");
        previous = key;
        const year = String(meta.years[key % meta.years.length]);
        if ((p.from && year < p.from) || (p.to && year > p.to)) continue;
        rows.push([
          String(meta.units[u][0]),
          year,
          name,
          ["9", "10"].includes(c[0]) ? "ICD-" + c[0] + "-CM" : c[0],
          position,
          universe,
          ...get(id, key, any, valid),
        ]);
      }
    }
    return {
      ...clinicalEntry,
      rows,
      source: base + path,
      note: "Agregados públicos. Categorias, diagnósticos, unidades, total nacional e universos sobrepõem-se. Não somar doentes ou episódios entre estas linhas.",
    };
  }
  const terms = (k: number) =>
    p.filters.filter((f) => f.column === k).map((f) => fold(f.value));
  if ([2, 3, 4, 5].some((i) => terms(i).length > 1))
    throw new HospitalScope(
      "Escolhe um diagnóstico, uma revisão, uma posição e um universo de cada vez."
    );
  const [diagnosis] = terms(2),
    [system] = terms(3),
    [position] = terms(4),
    [universe] = terms(5);
  const anyPosition = position === "d1 d10",
    valid = universe === "com validade estatistica";
  if (
    (position && !anyPosition && position !== "d1") ||
    (universe && !valid && universe !== "todos") ||
    (system && !diagnosis)
  )
    throw new HospitalScope("Indica D1 ou D1–D10 e o universo a consultar.");
  const root = blockReader(meta, await bytes(slug, "/dados/b0.atlas"), 0);
  let id = 0,
    revision = "Todas",
    name = "Todos os diagnósticos",
    code = "*";
  if (diagnosis) {
    const catalog: Code[] = JSON.parse(
      (await bytes(slug, "/dados/catalogo.atlas")).toString("utf8")
    );
    if (
      !Array.isArray(catalog) ||
      Math.ceil(catalog.length / meta.width) !== meta.chunkCount
    )
      throw Error("Incomplete diagnosis catalogue");
    const found: number[] = [];
    for (const [i, row] of Array.from(catalog.entries())) {
      if (
        row[1] === "s" ||
        (system && fold("ICD-" + row[0] + "-CM") !== system)
      )
        continue;
      if (fold(row[2]) === diagnosis || fold(row[3]) === diagnosis)
        found.push(i);
    }
    const category = found.filter(
      (i) => catalog[i][1] === "f" && fold(catalog[i][2]) === diagnosis
    );
    // A name can exist in several ICD revisions. Only narrow by actual
    // national coverage in the requested period, never by an assumed cut-off.
    let candidates = category.length ? category : found;
    if (candidates.length > 1 && p.from && p.to && !system) {
      candidates = candidates.filter((i) => {
        const revisionId = meta.special[catalog[i][0]];
        if (!Number.isInteger(revisionId)) throw Error("Missing revision");
        return meta.years.some(
          (y, k) =>
            String(y) >= p.from &&
            String(y) <= p.to &&
            root(revisionId, k, anyPosition, false)[0] > 0
        );
      });
    }
    if (candidates.length !== 1)
      throw new HospitalScope(
        "Indica um código ou uma categoria ICD inequívoca do Atlas. Não se somam diagnósticos sobrepostos."
      );
    id = candidates[0];
    const item = catalog[id];
    code = item[0];
    name = item[2] + " · " + item[3];
    revision = "ICD-" + code + "-CM";
    if (!Number.isInteger(meta.special[code])) throw Error("Missing revision");
  }
  const which = Math.floor(id / meta.width);
  const get = which
    ? blockReader(meta, await bytes(slug, "/dados/b" + which + ".atlas"), which)
    : root;
  const requested = terms(0),
    units = new Set<number>();
  for (const term of requested) {
    const hits = meta.units
      .map((x, i) => ({ i, labels: [fold(String(x[0])), fold(String(x[1]))] }))
      .filter((x) =>
        x.labels.some((s) => (" " + s + " ").includes(" " + term + " "))
      );
    if (hits.length !== 1)
      throw new HospitalScope(
        "Indica o nome da unidade ou ULS tal como consta do Atlas."
      );
    units.add(hits[0].i);
  }
  if (!units.size) {
    if (
      ["maximo", "minimo", "listar"].includes(p.op) &&
      p.from &&
      p.from === p.to
    )
      meta.units.forEach((_, i) => {
        if (i) units.add(i);
      });
    else units.add(0);
  }
  if (units.size > 1 && units.has(0))
    throw new HospitalScope(
      "O total do Atlas inclui as unidades. Escolhe unidades individuais para o confronto."
    );
  const rows: Datum["rows"] = [];
  for (const u of Array.from(units)) {
    for (const [i, y] of Array.from(meta.years.entries())) {
      const key = u * meta.years.length + i;
      if (
        !root(0, key, false, false)[0] ||
        (["9", "10"].includes(code) &&
          !root(meta.special[code], key, anyPosition, false)[0])
      )
        continue;
      rows.push([
        String(meta.units[u][0]),
        String(y),
        name,
        revision,
        anyPosition ? "D1–D10" : "D1",
        valid ? "Com validade estatística" : "Todos",
        ...get(id, key, anyPosition, valid),
      ]);
    }
  }
  if (!rows.length)
    throw new HospitalScope(
      "A edição não tem observações para essa unidade ou revisão."
    );
  const latest =
    p.op === "ultimo" && !p.from && !p.to ? rows.at(-1)?.[1] : undefined;
  const params = new URLSearchParams({
    d: String(id),
    u: String(Array.from(units)[0]),
    pos: String(+anyPosition),
    val: String(+valid),
  });
  return {
    ...clinicalEntry,
    rows: latest ? rows.filter((r) => r[1] === latest) : rows,
    source: base + "/?" + params.toString(),
    note:
      "Atlas dos Internamentos · " +
      name +
      " · " +
      revision +
      " · " +
      (anyPosition ? "D1–D10" : "diagnóstico principal") +
      " · " +
      (valid ? "com validade estatística" : "todos os registos") +
      ". Pessoas distintas apenas em cada ano e âmbito. As células sem cobertura da unidade ou revisão ficam de fora.",
  };
}
