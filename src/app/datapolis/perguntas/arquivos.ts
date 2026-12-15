import { fold, type Cell, type Column, type Entry, type Plan } from "./modelo";

type Input = {
  json: <T>(slug: string, path: string) => Promise<T>;
  bytes: (slug: string, path: string) => Promise<Buffer>;
  origin: (slug: string) => string;
};
type Data = { rows: Cell[][]; source: string; note: string };
type Adapter = { entry: Entry; read: (p: Plan) => Promise<Data> };
type Op = Plan["op"];
const text = (name: string): Column => [name, "text", ""];
const year: Column = ["Ano", "date", ""];
const number = (name: string, unit: string): Column => [name, "number", unit];
const regular: Op[] = [
  "listar",
  "ultimo",
  "maximo",
  "minimo",
  "comparar",
  "diferenca",
];
const archive: Op[] = ["listar", "ultimo", "contar"];
export class ArchiveScope extends Error {}
function check(ok: unknown) {
  if (!ok) throw Error("Public data no longer match their source contract");
}
function selected(p: Plan, s: string) {
  return (!p.from || s >= p.from) && (!p.to || s <= p.to + "\uffff");
}
function yearList(p: Plan, all: number[], max: number) {
  const years = all.filter((y) => selected(p, String(y)));
  if (
    !years.length ||
    years.length > max ||
    [p.from, p.to].some((y) => y && (!/^\d{4}$/.test(y) || !years.includes(+y)))
  )
    throw new ArchiveScope(
      "Selecciona um período de até " +
        max +
        " anos dentro da edição publicada."
    );
  return years;
}
const matches = (p: Plan, c: number, label: string) => {
  const filters = p.filters.filter((f) => f.column === c);
  return (
    !filters.length ||
    filters.some((f) =>
      (" " + fold(label) + " ").includes(" " + fold(f.value) + " ")
    )
  );
};
export function archives({ json, bytes, origin }: Input) {
  const out: Adapter[] = [];
  function add(
    project: string,
    id: string,
    title: string,
    columns: Column[],
    allowed: Op[],
    read: (p: Plan, slug: string) => Promise<Data>,
    additive?: number[]
  ) {
    out.push({
      entry: {
        project,
        id,
        title,
        columns,
        allowed,
        kind: "table",
        live: "federado",
        additive,
      },
      read: (p) => read(p, project),
    });
  }
  add(
    "atlas-da-jurisprudencia",
    "acordaos",
    "Acórdãos por tribunal, processo, relator, desfecho, votação, sector e descritores",
    [
      text("Processo"),
      ["Data", "date", ""],
      text("Tribunal"),
      text("Relator"),
      text("Descritores"),
      text("Desfecho"),
      text("Votação"),
      text("Outros magistrados"),
      text("Sectores"),
      ["Documento", "link", ""],
      text("Sigla"),
    ],
    archive,
    async (p, slug) => {
      type Block = { path: string; first: string; last: string; rows: number };
      const [{ native }, m] = await Promise.all([
        json<{ native: { blocks: Block[]; observations: number }[] }>(
          slug,
          "/dados/datapolis/manifest.json"
        ),
        json<{
          batches: number[];
          total: number;
          names: string[];
          sectors: string[];
          courts: Record<string, string>;
          urls: Record<string, string>;
        }>(slug, "/meta.json"),
      ]);
      const blocks = native[0].blocks,
        rows: Cell[][] = [];
      check(
        m.total === native[0].observations &&
          m.batches.length === blocks.length &&
          blocks.every(
            (v, i) =>
              v.rows === m.batches[i] && v.path === "/dados/i" + i + ".bin"
          )
      );
      for (const b of blocks) {
        if (
          (p.to && p.to.slice(0, 4) < b.first) ||
          (p.from && p.from.slice(0, 4) > b.last)
        )
          continue;
        const chunk = await json<
          [
            number,
            string,
            string,
            number,
            string,
            string,
            string,
            string,
            number[] | null,
            number,
            number,
          ][]
        >(slug, b.path);
        check(chunk.length === b.rows);
        for (const [
          date,
          court,
          proc,
          author,
          tags,
          key,
          decision,
          vote,
          others,
          mask,
        ] of chunk) {
          const day = String(date).replace(
            /^(\d{4})(\d{2})(\d{2})$/,
            "$1-$2-$3"
          );
          if (
            !selected(p, day) ||
            !matches(p, 10, court) ||
            !matches(p, 2, m.courts[court])
          )
            continue;
          const link =
            court === "TdC"
              ? key
              : court === "TC"
                ? "https://www.tribunalconstitucional.pt/tc/acordaos/" +
                  key +
                  ".html"
                : m.urls[court] +
                  Buffer.from(key, "base64url").toString("hex") +
                  "?OpenDocument";
          const row = [
            proc || key,
            day,
            m.courts[court],
            m.names[author] || null,
            tags?.replace(/\|/g, " · ") || null,
            decision || null,
            vote || null,
            Array.isArray(others)
              ? others.map((i) => m.names[i]).join(" · ")
              : null,
            m.sectors.filter((_, i) => mask & (1 << i)).join(" · ") || null,
            link.startsWith("https://") ? link : null,
            court,
          ];
          if (
            p.filters.every((f) =>
              matches(p, f.column, String(row[f.column] ?? ""))
            )
          )
            rows.push(row);
        }
      }
      return {
        rows,
        source: origin(slug) + "/meta.json",
        note: "Uma linha por acórdão. Os campos em branco correspondem a informação não apurada. Os descritores reproduzem a indexação de origem.",
      };
    }
  );
  add(
    "beneficios-fiscais-portugal",
    "beneficiarios",
    "Benefícios fiscais líquidos por entidade e ano",
    [text("Beneficiário"), year, text("NIF"), number("Benefício líquido", "€")],
    [...regular, "contar", "somar"],
    async (p, slug) => {
      const m = await json<{
        years: number[];
        shards: number;
        stats: Record<string, { net: number; n: number }>;
      }>(slug, "/data/summary.json");
      check(Number.isInteger(m.shards) && m.shards > 0 && m.shards <= 32);
      const years = yearList(p, m.years, 3),
        rows: Cell[][] = [];
      for (let i = 0; i < m.shards; i++) {
        const names = new Map(
          (
            await json<[number, number, string[]][]>(
              slug,
              "/data/names/" + i + ".bin"
            )
          ).map((r) => [r[0], r[2]])
        );
        for (const y of years) {
          const list = await json<
            [number, number, number[], number[], number?][]
          >(slug, "/data/years/" + y + "/" + i + ".bin");
          for (const [id, value, , , j] of list) {
            const name = names.get(id)?.[j ?? 0];
            check(name && Number.isSafeInteger(value));
            rows.push([name!, String(y), String(id), value / 100]);
          }
        }
      }
      for (const y of years) {
        const group = rows.filter((r) => r[1] === String(y));
        check(
          group.length === m.stats[y].n &&
            group.reduce((n, r) => n + Math.round(Number(r[3]) * 100), 0) ===
              m.stats[y].net
        );
      }
      return {
        rows,
        source: origin(slug) + "/data/summary.json",
        note: "Autoridade Tributária · um registo por beneficiário e ano. Valores líquidos reconciliados com a edição anual.",
      };
    },
    [3]
  );
  add(
    "atlas-dos-apoios-publicos",
    "pares-anuais",
    "Apoios públicos anuais por beneficiário e concedente",
    [
      text("Beneficiário"),
      year,
      text("Concedente"),
      text("NIF do beneficiário"),
      text("NIF do concedente"),
      number("Registos", "registos"),
      number("Com valor", "registos"),
      number("Montante conhecido", "€"),
    ],
    [...regular, "somar"],
    async (p, slug) => {
      const root = "/data/actual/";
      type Person = [string, string, number, string];
      const [m, donors, bens] = await Promise.all([
        json<{
          years: {
            y: number;
            groups: number;
            n: number;
            v: number;
            missing: number;
          }[];
        }>(slug, root + "manifest.json"),
        json<Person[]>(slug, root + "donors.json.gz"),
        json<Person[]>(slug, root + "bens.json.gz"),
      ]);
      const years = yearList(
          p,
          m.years.map((r) => r.y),
          2
        ),
        rows: Cell[][] = [];
      for (const y of years) {
        const item = m.years.find((r) => r.y === y)!,
          b = await bytes(slug, root + "f" + y + ".bin.gz");
        check(b.length === 28 * item.groups);
        let count = 0,
          total = 0,
          known = 0;
        for (let i = 0; i < b.length; i += 28) {
          const d = donors[b.readUInt32LE(i)],
            r = bens[b.readUInt32LE(i + 4)],
            n = b.readUInt32LE(i + 12),
            k = b.readUInt32LE(i + 16),
            value = b.readDoubleLE(i + 20);
          check(d && r && k <= n && Number.isSafeInteger(value));
          count += n;
          known += k;
          total += value;
          rows.push([
            r[0],
            String(y),
            d[0],
            r[1] || null,
            d[1] || null,
            n,
            k,
            k ? value / 100 : null,
          ]);
        }
        check(
          count === item.n && count - known === item.missing && total === item.v
        );
      }
      return {
        rows,
        source: origin(slug) + root + "manifest.json",
        note: "IGF · grupos anuais de concedente e beneficiário. O montante inclui apenas as atribuições com valor conhecido. As identidades indeterminadas não representam beneficiários distintos.",
      };
    },
    [7]
  );
  const topics = [
    "Contribuintes por distrito de residência",
    "Contribuintes por sexo e escalão etário",
    "Contribuições pagas por distrito de residência",
    "Beneficiários de prestações por distrito de residência",
    "Beneficiários de prestações por sexo e escalão etário",
    "Prestações pagas por distrito de residência",
    "Novas inscrições por distrito de residência",
    "Novas inscrições por sexo e escalão etário",
  ];
  for (const freq of ["monthly", "annual"])
    topics.forEach((title, i) => {
      const id = "Q" + (i + 1),
        monthly = freq === "monthly",
        unit = [2, 5].includes(i) ? "€" : "pessoas";
      if (monthly && !i) return;
      add(
        "atlas-imigracao",
        "ss-" + freq + "-" + id.toLowerCase(),
        title + " · estrangeiros · " + (monthly ? "mensal" : "anual"),
        [
          text("Grupo"),
          [monthly ? "Mês" : "Ano", "date", ""],
          number(title, unit),
        ],
        regular,
        async (p, slug) => {
          type Book = {
            periods: string[];
            tables: {
              id: string;
              unit: string;
              rows: { key: string[]; values: (number | null)[] }[];
            }[];
          };
          const d = (
              await json<Record<string, Book>>(
                slug,
                "/dados/seguranca-social.json"
              )
            )[freq],
            q = d.tables.find((t) => t.id === id)!;
          check(q && q.unit === (unit === "€" ? "EUR" : "pessoas"));
          const rows: Cell[][] = [];
          for (const row of q.rows) {
            check(row.values.length === d.periods.length);
            for (let j = 0; j < d.periods.length; j++)
              rows.push([row.key.join(" · "), d.periods[j], row.values[j]]);
          }
          return {
            rows,
            source: origin(slug) + "/dados/seguranca-social.json",
            note:
              "Segurança Social · " +
              id +
              " · quadro " +
              (monthly ? "mensal" : "anual") +
              ". Os totais e os grupos não são aditivos.",
          };
        }
      );
    });
  add(
    "atlas-da-mortalidade",
    "series-diarias",
    "Óbitos diários por território ou escalão publicado",
    [
      text("Série"),
      ["Dia", "date", ""],
      number("Óbitos", "óbitos"),
      text("Grupo"),
    ],
    regular,
    async (p, slug) => {
      const { daily: d } = await json<{
        daily: {
          dates: string[];
          series: { label: string; group: string; values: (number | null)[] }[];
        };
      }>(slug, "/api/edicao");
      if (!p.filters.some((f) => f.column === 0))
        throw new ArchiveScope(
          "Indica o nome da série ou território publicado no Atlas da Mortalidade."
        );
      const series = d.series.filter((s) => matches(p, 0, s.label));
      if (!series.length || series.length > 5)
        throw new ArchiveScope("Indica uma série de mortalidade inequívoca.");
      const rows: Cell[][] = [];
      for (const s of series) {
        check(s.values.length === d.dates.length);
        d.dates.forEach((day, i) => {
          if (selected(p, day))
            rows.push([s.label, day, s.values[i], s.group ?? null]);
        });
      }
      if (
        rows.some((r) => r[2] == null) &&
        !["listar", "ultimo"].includes(p.op)
      )
        throw new ArchiveScope("Faltam dias na série pedida.");
      return {
        rows,
        source: origin(slug) + "/api/edicao",
        note: "SICO · óbitos observados em cada série diária. As séries territoriais e etárias podem sobrepor-se.",
      };
    }
  );
  return out;
}
