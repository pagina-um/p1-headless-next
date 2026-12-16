import { socialBook } from "./imigracao";
import {
  portion,
  fold,
  type Cell,
  type Column,
  type Entry,
  type Plan,
} from "./modelo";

import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Open a verified, bounded public partition with Node's own SQLite reader. No SQL or path comes from the question.
function inspectLedger(
  data: Buffer,
  count: number,
  visit: (r: Record<string, Cell>) => void
) {
  const node = process as unknown as {
    getBuiltinModule: (id: string) => {
      DatabaseSync: new (
        path: string,
        opts: { readOnly: boolean; allowExtension: boolean }
      ) => {
        exec: (sql: string) => void;
        prepare: (sql: string) => { all: () => Record<string, Cell>[] };
        close: () => void;
      };
    };
  };
  const { DatabaseSync } = node.getBuiltinModule("node:sqlite");
  check(
    data.subarray(0, 16).toString() === "SQLite format 3\0" &&
      count > 0 &&
      count <= 20000
  );
  const dir = mkdtempSync(join(tmpdir(), "datapolis-oe-"));
  try {
    const path = join(dir, "f.db");
    writeFileSync(path, data, { flag: "wx", mode: 0o600 });
    const db = new DatabaseSync(path, {
      readOnly: true,
      allowExtension: false,
    });
    try {
      db.exec("PRAGMA trusted_schema=OFF; PRAGMA query_only=ON");
      check(
        db.prepare("SELECT type FROM sqlite_schema WHERE name='f'").all()[0]
          ?.type === "table"
      );
      const rows = db.prepare("SELECT * FROM f LIMIT 20001").all();
      check(rows.length === count);
      rows.forEach(visit);
    } finally {
      db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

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
  const years = portion(
    p,
    all.filter((y) => selected(p, String(y))),
    1
  );
  if (p.window && years.length) {
    p.window.label = String(years[0]);
    return years;
  }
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
      for (const b of portion(
        p,
        blocks.filter(
          (b) => (!p.from || p.from <= b.last) && (!p.to || p.to >= b.first)
        ),
        4
      )) {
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
      const money = (cents: number) =>
        (cents / 100).toLocaleString("pt-PT", {
          style: "currency",
          currency: "EUR",
        });
      const notes = years.map((y) => {
        const group = rows.filter((r) => r[1] === String(y));
        const total = group.reduce(
          (n, r) => n + Math.round(Number(r[3]) * 100),
          0
        );
        const delta = total - m.stats[y].net;
        // The original AT importer tolerates at most EUR 20 of accumulated rounding per year.
        check(
          group.length === m.stats[y].n &&
            new Set(group.map((r) => r[2])).size === group.length &&
            Number.isSafeInteger(delta) &&
            Math.abs(delta) <= 2000
        );
        return (
          y +
          " · Total anual da AT " +
          money(m.stats[y].net) +
          (delta
            ? ". Soma das fichas " +
              money(total) +
              ". Diferença " +
              (delta > 0 ? "+" : "") +
              money(delta)
            : ". A soma das fichas coincide com o total anual") +
          "."
        );
      });
      return {
        rows,
        source: origin(slug) + "/data/summary.json",
        note:
          "Autoridade Tributária · um registo por beneficiário e ano. Totais antes de aplicar filtros de entidade. " +
          notes.join(" "),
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
          const d = (await socialBook<Record<string, Book>>(json))[freq],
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
      if (!p.window && !p.filters.some((f) => f.column === 0))
        throw new ArchiveScope(
          "Indica o nome da série ou território publicado no Atlas da Mortalidade."
        );
      const series = portion(
        p,
        d.series.filter((s) => matches(p, 0, s.label)),
        5
      );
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
  add(
    "estado-em-contas",
    "series-orcamentais",
    "Séries orçamentais por fase, universo, entidade e período",
    [
      text("Indicador"),
      ["Período", "date", ""],
      text("Código da série"),
      text("Fase"),
      text("Base"),
      text("Universo"),
      text("Entidade"),
      text("Comparabilidade"),
      number("Valor", "€"),
      text("Fonte"),
      text("Localização"),
      text("Nota"),
      ["Documento", "link", ""],
    ],
    [...regular, "contar"],
    async (_p, slug) => {
      const m = await json<{
        series: string;
        sources: Record<string, { url: string }>;
      }>(slug, "/data/manifest.json");
      const path = "/data/" + m.series;
      check(/^series-[a-f0-9]+\.bin$/.test(m.series));
      const d = await json<
        {
          label: string;
          y: number;
          p: string;
          s: string;
          ph: string;
          basis: string;
          u: string;
          ent: string;
          cmp: string;
          v: number | null;
          src: string;
          loc: string;
          note: string;
        }[]
      >(slug, path);
      const rows = d.map((r) => {
        check(
          Number.isInteger(r.y) &&
            /^(A|M0[1-9]|M1[0-2])$/.test(r.p) &&
            r.s &&
            (r.v === null || Number.isFinite(r.v))
        );
        return [
          r.label,
          String(r.y) + (r.p === "A" ? "" : "-" + r.p.slice(1)),
          r.s,
          r.ph,
          r.basis,
          r.u,
          r.ent,
          r.cmp,
          r.v,
          r.src,
          r.loc,
          r.note,
          m.sources[r.src]?.url ?? null,
        ].map((v) => v ?? null);
      });
      return {
        rows,
        source: origin(slug) + path,
        note: "Estado em Contas · a fase distingue propostas, orçamentos aprovados, execução e contas. Os valores acumulados não são aditivos.",
      };
    }
  );
  const metrics: Record<string, string> = {
    assets: "Activo",
    liabilities: "Passivo",
    equity: "Capital próprio",
    profit: "Resultado líquido",
    priorProfit: "Resultado anterior",
    currentAssets: "Activo corrente",
    currentLiabilities: "Passivo corrente",
    cash: "Caixa",
    ocf: "Fluxo de caixa operacional",
    priorOcf: "Fluxo operacional anterior",
    staff: "Gastos com pessoal",
    revenue: "Rendimentos",
    turnover: "Volume de negócios",
    netTransfers: "Transferências líquidas",
    playerResultAfterAmortisation: "Resultado dos jogadores após amortizações",
    operatingBeforePlayers: "Resultado operacional antes de jogadores",
  };
  add(
    "sad-em-contas",
    "contas-sociedades",
    "Contas anuais das sociedades desportivas e indicadores financeiros",
    [
      text("Sociedade"),
      ["Fecho", "date", ""],
      text("NIPC"),
      text("Perímetro"),
      text("Clube"),
      text("Forma jurídica"),
      ...Object.values(metrics).map((name) => number(name, "M€")),
      text("Relatório"),
      text("Páginas"),
      ["Documento", "link", ""],
      text("Nota"),
    ],
    [...regular, "contar"],
    async (_p, slug) => {
      type Report = {
        club: string;
        end: string;
        scope: string;
        metrics: Record<string, number | null>;
        origin: string;
        pages: string;
        source: string;
        note: string;
      };
      const d = await json<{
        societies: {
          name: string;
          nipc: string;
          form: string;
          record?: Report;
          history?: Report[];
        }[];
      }>(slug, "/data.js");
      const rows: Cell[][] = [];
      const seen = new Set<string>();
      for (const s of d.societies)
        for (const r of [s.record, ...(s.history ?? [])]) {
          if (!r) continue;
          const key = JSON.stringify([s.name, r.end, r.scope]);
          check(
            !seen.has(key) &&
              /^\d{4}(?:-\d{2}-\d{2})?$/.test(r.end) &&
              Object.entries(r.metrics).every(
                ([k, n]) =>
                  Object.hasOwn(metrics, k) && (n == null || Number.isFinite(n))
              )
          );
          seen.add(key);
          rows.push(
            [
              s.name,
              r.end,
              s.nipc ? String(s.nipc) : null,
              r.scope,
              r.club,
              s.form,
              ...Object.keys(metrics).map((k) => r.metrics[k] ?? null),
              r.origin,
              r.pages,
              r.source,
              r.note,
            ].map((v) => v ?? null)
          );
        }
      return {
        rows,
        source: origin(slug) + "/data.js",
        note: "Relatórios e contas · montantes em milhões de euros. Distinguir contas individuais e consolidadas. Os rácios e as rubricas em falta não são imputados.",
      };
    }
  );
  type Cinema = {
    films: Cell[][];
    grants: Cell[][];
    sources: Record<string, { url: string }>;
    dictionary: string[];
    grantsMethod: string;
  };
  for (const film of [true, false]) {
    add(
      "cinema-portugues-em-contas",
      film ? "bilheteira-filmes" : "apoios-filmes",
      film
        ? "Filmes, espectadores, sessões e receita bruta"
        : "Apoios ao cinema por obra, empresa e realizador",
      film
        ? [
            text("Filme"),
            year,
            text("Realizador"),
            text("Produtor"),
            text("Distribuidor"),
            text("Estreia"),
            text("Tipo"),
            number("Espectadores", "espectadores"),
            number("Receita bruta", "€"),
            number("Sessões", "sessões"),
            text("Data de referência"),
            ["Fonte", "link", ""],
            text("Informação adicional"),
            ["Ficha técnica", "link", ""],
            text("Nota"),
            text("Duração"),
          ]
        : [
            text("Obra"),
            year,
            text("Modalidade"),
            text("Empresa"),
            text("Realizador"),
            number("Montante", "€"),
            ["Fonte", "link", ""],
            text("Filme associado"),
            text("Informação adicional"),
            text("Nota"),
          ],
      film ? [...regular, "contar"] : [...regular, "contar", "somar"],
      async (_p, slug) => {
        const d = await json<Cinema>(slug, "/");
        const decode = (v: Cell) => {
          if (typeof v !== "number") return v ?? null;
          check(typeof d.dictionary[v] === "string");
          return d.dictionary[v];
        };
        const link = (key: Cell) => d.sources[String(decode(key))]?.url ?? null;
        const rows = (film ? d.films : d.grants).map((r) => {
          check(
            typeof r[film ? 1 : 2] === "number" &&
              (film ? [7, 8, 9] : [5]).every(
                (i) => r[i] == null || Number.isFinite(r[i])
              )
          );
          const t = (i: number) => decode(r[i]);
          if (film)
            return [
              t(0),
              String(r[1]),
              t(2),
              t(3),
              t(4),
              t(5),
              t(6),
              r[7] ?? null,
              r[8] ?? null,
              r[9] ?? null,
              t(10),
              link(r[11]),
              t(12),
              link(r[13]),
              t(14),
              t(15),
            ];
          const f = r[7];
          check(f == null || (typeof f === "number" && d.films[f]));
          return [
            t(0),
            String(r[2]),
            t(1),
            t(3),
            t(4),
            r[5] ?? null,
            link(r[6]),
            typeof f === "number" ? decode(d.films[f][0]) : null,
            t(8),
            t(9),
          ];
        });
        return {
          rows,
          source: origin(slug) + "/",
          note: film
            ? "Cinema Português em Contas · valores disponíveis por filme e data de referência. Os campos vazios não indicam zero."
            : d.grantsMethod,
        };
      },
      film ? undefined : [5]
    );
  }
  const fields = [
    "entity",
    "item",
    "ministry",
    "phase",
    "op",
    "metric",
    "period",
    "basis",
    "source",
    "level",
    "program",
    "measure",
    "functional",
    "fund",
    "organic",
    "project",
    "universe",
    "consolidation",
    "series",
    "note",
    "additive",
    "status",
    "original",
    "path",
  ];
  const labels = [
    "Entidade",
    "Rubrica",
    "Ministério",
    "Fase",
    "Operação",
    "Medida financeira",
    "Período",
    "Base",
    "Fonte",
    "Nível",
    "Programa",
    "Medida",
    "Classificação funcional",
    "Fundo",
    "Orgânica",
    "Projecto",
    "Universo",
    "Consolidação",
    "Série",
    "Nota",
    "Aditividade",
    "Estado",
    "Designação original",
    "Hierarquia",
  ];
  add(
    "estado-em-contas",
    "rubricas-orcamentais",
    "Rubricas orçamentais por entidade, ministério, fase, operação e classificação",
    [
      text(labels[0]),
      year,
      number("Montante", "€"),
      ...labels.slice(1).map(text),
      text("Código da entidade"),
      text("Localização"),
      ["Documento", "link", ""],
      text("Detalhe"),
    ],
    archive,
    async (p, slug) => {
      type Shard = {
        year: number;
        n: number;
        path: string;
        dims: Record<string, number[]>;
      };
      type Registry = {
        shards: Shard[];
        fields: string[];
        values: Record<string, string[]>;
        entities: Record<string, { name: string; code: string }>;
        sources: Record<string, { url: string }>;
      };
      const m = await json<{
        years: number[];
        records: number;
        catalog: string;
        partitions: number;
      }>(slug, "/data/manifest.json");
      const [y] = p.window ? [] : yearList(p, m.years, 1);
      const read = async (name: string) => {
        check(/^(catalogo|q-[a-z0-9-]+)-[a-f0-9]{14}\.bin$/.test(name));
        const b = await bytes(slug, "/data/" + name);
        check(
          createHash("sha256").update(b).digest("hex").slice(0, 14) ===
            name.slice(-18, -4)
        );
        return b;
      };
      const c: Registry = JSON.parse((await read(m.catalog)).toString("utf8"));
      check(
        JSON.stringify(c.fields) === JSON.stringify(fields) &&
          c.shards.length === m.partitions &&
          new Set(c.shards.map((s) => s.path)).size === m.partitions &&
          c.shards.reduce((sum, s) => sum + s.n, 0) === m.records
      );
      const keys = (field: string, id: number) =>
        field === "entity"
          ? (c.entities[id]?.name ?? c.values[field][id])
          : c.values[field][id];
      const limits = new Map<string, Set<number>>();
      for (let i = 0; i < fields.length; i++) {
        const field = fields[i],
          col = i === 0 ? 0 : i + 2;
        if (p.filters.some((f) => f.column === col)) {
          const ids = new Set<number>();
          c.values[field].forEach((_, id) => {
            if (matches(p, col, keys(field, id))) ids.add(id);
          });
          limits.set(field, ids);
        }
      }
      const parts = portion(
        p,
        c.shards.filter(
          (s) =>
            (p.window ? selected(p, String(s.year)) : s.year === y) &&
            Array.from(limits).every(
              ([f, ids]) => !s.dims[f] || s.dims[f].some((id) => ids.has(id))
            )
        ),
        1
      );
      if (parts.length > 14)
        throw new ArchiveScope(
          "Indica também uma entidade, rubrica, ministério ou fase para delimitar a consulta orçamental."
        );
      const rows: Cell[][] = [];
      for (const s of parts) {
        const data = await read(s.path);
        inspectLedger(data, s.n, (raw) => {
          check(
            raw.yr === s.year &&
              (raw.value === null || Number.isSafeInteger(raw.value))
          );
          for (const [field, ids] of Array.from(limits))
            if (!ids.has(Number(raw[field]))) return;
          if (rows.length >= 35000)
            throw new ArchiveScope(
              "Delimita a consulta com uma entidade, rubrica ou fase. O conjunto excede 35.000 registos."
            );
          const dims = fields.map((f) => keys(f, Number(raw[f])));
          check(dims.every((v) => typeof v === "string"));
          rows.push([
            dims[0],
            String(s.year),
            raw.value == null ? null : Number(raw.value) / 100,
            ...dims.slice(1),
            c.entities[Number(raw.entity)]?.code ?? null,
            raw.loc,
            c.sources[dims[8]]?.url ?? null,
            raw.extra || null,
          ]);
        });
      }
      return {
        rows,
        source: origin(slug) + "/data/" + m.catalog,
        note: "Estado em Contas · linhas, subtotais e totais podem sobrepor-se. A contagem refere-se a registos orçamentais. Os valores omissos conservam o estado da fonte.",
      };
    }
  );
  add(
    "atlas-dos-cursos-superiores",
    "acesso-fases",
    "Acesso ao ensino superior, vagas, colocados, notas e procura por fase",
    [
      text("Curso"),
      year,
      text("Fase"),
      text("Instituição"),
      text("Unidade orgânica"),
      text("Código do curso"),
      text("Código da unidade"),
      text("Grau"),
      text("Sector"),
      text("Tipo"),
      text("Local"),
      text("Área"),
      number("Vagas", "vagas"),
      number("Colocados", "colocados"),
      number("Nota do último colocado", "pontos"),
      number("Vagas sobrantes", "vagas"),
      number("Candidatos", "candidatos"),
      number("Candidatos em primeira opção", "candidatos"),
      text("Âmbito da nota"),
      text("Definição de vagas"),
      ["Colocações", "link", ""],
      ["Procura", "link", ""],
    ],
    [...regular, "contar"],
    async (p, slug) => {
      type Meta = {
        count: number;
        rotuloNota: string;
        rotuloVagas: string;
        fonte: string;
        candidatosFonte?: string;
      };
      const m = await json<{
        acesso: Record<string, { fases: Record<string, Meta> }>;
      }>(slug, "/dados/indice.json");
      const years = yearList(p, Object.keys(m.acesso).map(Number), 5);
      const rows: Cell[][] = [];
      for (const y of years) {
        const d = await json<{
          pares: string[][];
          fases: Record<string, [number, ...(number | null)[]][]>;
        }>(slug, "/dados/acesso/" + y + ".json");
        check(
          Object.keys(d.fases).length === Object.keys(m.acesso[y].fases).length
        );
        for (const [phase, list] of Object.entries(d.fases)) {
          const meta = m.acesso[y].fases[phase];
          check(list.length === meta.count);
          for (const [i, v, placed, score, free, candidates, first] of list) {
            const [
              code,
              course,
              unit,
              name,
              degree,
              inst,
              sector,
              type,
              location,
              area,
            ] = d.pares[i];
            check(
              name &&
                unit &&
                [v, placed, score, free, candidates, first].every(
                  (n) => n === null || Number.isFinite(n)
                )
            );
            rows.push(
              [
                name,
                String(y),
                phase,
                inst,
                unit,
                course,
                code,
                degree,
                sector,
                type,
                location,
                area,
                v,
                placed,
                score,
                free,
                candidates,
                first,
                meta.rotuloNota,
                meta.rotuloVagas,
                meta.fonte,
                meta.candidatosFonte ?? null,
              ].map((v) => v ?? null)
            );
          }
        }
      }
      return {
        rows,
        source: origin(slug) + "/dados/indice.json",
        note: "DGES · nota na escala de 0 a 200. Um candidato pode concorrer a vários pares instituição e curso. Consultar a fase e o âmbito da nota.",
      };
    }
  );
  const security = [
    ...["2013", "2024"].flatMap((edition) =>
      ["599", "600", "995"].map((code) => [
        "municipios-" + code + "-" + edition,
        (
          {
            "599": "Crimes por categoria",
            "600": "Crimes por tipo",
            "995": "Taxas de criminalidade por tipo",
          } as Record<string, string>
        )[code] +
          " · NUTS " +
          edition,
        code === "995" ? "‰" : "n.º",
      ])
    ),
    [
      "municipios-taxa-calculada",
      "Taxas de criminalidade calculadas por concelho",
      "crimes por mil habitantes",
    ],
    [
      "municipios-densidade",
      "Densidade de crimes por concelho",
      "crimes por km²",
    ],
    [
      "rasi-territorios",
      "Participações por território no RASI",
      "participações",
    ],
    ["apav-municipal", "Pessoas apoiadas pela APAV por município", "pessoas"],
  ];
  for (const [id, title, unit] of security)
    add(
      "atlas-da-seguranca",
      id,
      title,
      [
        text("Território"),
        year,
        text("Categoria"),
        text("Nível territorial"),
        text("Código territorial"),
        number("Valor", unit),
        text("Nota"),
        ["Fonte", "link", ""],
      ],
      [...regular, "contar"],
      async (_p, slug) => {
        const path = "/dados/" + id + ".json";
        const d = await json<{
          dims: string[];
          labels: string[][];
          s: [number[], [string, number | null, number, number][]][];
          links: string[];
          notes: string[];
        }>(slug, path);
        const len = d.dims.length;
        check(
          d.labels.length === len &&
            [3, 4, 5].includes(len) &&
            d.labels[len - 1].length === 1 &&
            d.labels[len - 1][0] === unit
        );
        const rows: Cell[][] = [];
        for (const [indices, pts] of d.s) {
          const t = indices.map((j, i) => d.labels[i][j]);
          check(t.length === len && t.every((v) => v != null));
          for (const [date, value, j, k] of pts) {
            check(
              /^\d{4}$/.test(date) && (value === null || Number.isFinite(value))
            );
            rows.push([
              len === 3 ? t[1] : t[0],
              String(date),
              len === 3 ? t[0] : t[2],
              len === 3 ? null : len === 4 ? "Município" : t[1],
              len === 3 ? null : len === 4 ? t[1] : t[3],
              value,
              d.notes[j] ?? null,
              d.links[k]?.startsWith("https://") ? d.links[k] : null,
            ]);
          }
        }
        return {
          rows,
          source: origin(slug) + path,
          note:
            "Atlas da Segurança · " +
            title +
            ". A contagem refere-se a observações. Distinguir categorias e níveis geográficos. Os valores ausentes mantêm a nota de origem.",
        };
      }
    );
  add(
    "transparencia-dos-media",
    "titulares",
    "Titulares, editores e responsáveis por órgão de comunicação",
    [
      text("Órgão"),
      text("Proprietário"),
      text("Editor"),
      text("Responsável"),
      text("Tipo"),
      text("Distrito"),
      text("Registo"),
      text("Origem"),
      text("Identificador do órgão"),
      text("Identificador do proprietário"),
      ["Órgão na ERC", "link", ""],
      ["Proprietário na ERC", "link", ""],
    ],
    ["listar", "contar"],
    async (_p, slug) => {
      type Owner = { nome: string; id: string; url: string };
      const data = await json<
        (Record<
          | "nome"
          | "proprietario"
          | "editor"
          | "responsavel"
          | "tipo"
          | "distrito"
          | "registo"
          | "origemProprietario"
          | "id"
          | "url"
          | "proprietarioId"
          | "proprietarioUrl",
          string
        > & { proprietarios: Owner[] })[]
      >(slug, "/dados/orgaos.json");
      const rows = data.flatMap((r) =>
        (r.proprietarios.length
          ? r.proprietarios
          : [
              {
                nome: r.proprietario,
                id: r.proprietarioId,
                url: r.proprietarioUrl,
              },
            ]
        ).map((o) =>
          [
            r.nome,
            o.nome,
            r.editor,
            r.responsavel,
            r.tipo,
            r.distrito,
            r.registo,
            r.origemProprietario,
            r.id,
            o.id,
            r.url,
            o.url,
          ].map((t) => t || null)
        )
      );
      return {
        rows,
        source: origin(slug) + "/dados/orgaos.json",
        note: "ERC · uma linha por ligação de propriedade ou ficha sem titular identificado. Os órgãos com vários titulares surgem em várias linhas.",
      };
    }
  );
  add(
    "transparencia-dos-media",
    "contrapartes",
    "Contrapartes declaradas pelos operadores dos media",
    [
      text("Contraparte"),
      year,
      text("Entidade declarante"),
      text("Grupo"),
      text("Percentagem declarada"),
      text("Identificador da entidade"),
      ["Declaração", "link", ""],
    ],
    archive,
    async (_p, slug) => {
      const [ent, rows] = await Promise.all([
        json<{ id: string; nome: string }[]>(slug, "/dados/entidades.json"),
        json<
          {
            nome: string;
            ano: number;
            entidade: string;
            grupo: string;
            percentagem: string;
            url: string;
          }[]
        >(slug, "/dados/contrapartes.json"),
      ]);
      const names = new Map(ent.map((r) => [r.id, r.nome]));
      return {
        rows: rows.map((r) =>
          [
            r.nome,
            String(r.ano),
            names.get(r.entidade) ?? null,
            r.grupo,
            r.percentagem,
            r.entidade,
            r.url,
          ].map((t) => t || null)
        ),
        source: origin(slug) + "/dados/contrapartes.json",
        note: "ERC · relações declaradas em cada ano. A percentagem conserva a notação e o universo da declaração.",
      };
    }
  );
  add(
    "atlas-do-futebol",
    "incidencias",
    "Incidências por jogo, clube e jogador, incluindo assistências e cartões",
    [
      text("Jogo"),
      ["Data", "date", ""],
      text("Competição"),
      text("Época"),
      text("Equipa"),
      text("Incidência"),
      text("Jogador"),
      text("Minuto"),
      text("Assistência"),
      text("Jogador substituído"),
      text("Período"),
      text("Pormenor"),
      text("Fonte"),
      ["Ficha", "link", ""],
      text("Chave do jogo"),
      text("Outro interveniente"),
    ],
    archive,
    async (p, slug) => {
      type Sheet = {
        score: number[];
        sources: string[][];
        groups: Record<string, [number, Cell[][]]>;
      };
      type Fixtures = { t: string[]; ids: string[]; m: Cell[][] };
      const [cat, index] = await Promise.all([
        json<{ comps: { id: string; n: string; y: [string, number][] }[] }>(
          slug,
          "/data/catalogo.pack"
        ),
        json<{ parts: Record<string, number[]> }>(
          slug,
          "/data/fichas/indice.pack"
        ),
      ]);
      const types: Record<string, string> = {
        goal: "Golo",
        own_goal: "Autogolo",
        penalty_goal: "Golo de penálti",
        yellow: "Cartão amarelo",
        red: "Cartão vermelho",
        second_yellow: "Segundo amarelo",
        sub: "Substituição",
        shootout_goal: "Golo no desempate",
        shootout_missed: "Falha no desempate",
        penalty_missed: "Penálti falhado",
        var: "VAR",
      };
      const parts = cat.comps
        .filter((c) => matches(p, 2, c.n))
        .flatMap((c) =>
          Array.from(
            new Set(
              c.y
                .filter(
                  ([s]) =>
                    matches(p, 3, s) &&
                    (!p.from ||
                      Number(s.slice(0, 4)) + 1 >= +p.from.slice(0, 4)) &&
                    (!p.to || Number(s.slice(0, 4)) <= +p.to.slice(0, 4))
                )
                .map((t) => t[1])
            )
          )
            .filter((part) => index.parts[c.id]?.includes(part))
            .map((part) => ({ c, part }))
        );
      const batch = portion(p, parts, 1);
      if (!batch.length || batch.length > 5)
        throw new ArchiveScope(
          "Indica uma competição e uma época com fichas de jogo publicadas."
        );
      const rows: Cell[][] = [];
      for (const { c, part } of batch) {
        check(/^[a-f0-9]{14}$/.test(c.id) && Number.isSafeInteger(part));
        const key = c.id + "-" + part + ".pack";
        const [games, sheets] = await Promise.all([
          json<Record<string, Fixtures>>(slug, "/data/e/" + key),
          json<Record<string, Record<string, Sheet>>>(
            slug,
            "/data/fichas/" + key
          ),
        ]);
        for (const [season, block] of Object.entries(sheets)) {
          if (!matches(p, 3, season)) continue;
          const d = games[season];
          check(d && Array.isArray(d.m));
          const fixture = (r: Cell[]) =>
            [r[0] || 0, d.ids[Number(r[1])], d.ids[Number(r[2])]].join(".");
          const counts = new Map<string, number>();
          for (const m of d.m)
            counts.set(fixture(m), (counts.get(fixture(m)) ?? 0) + 1);
          for (const m of d.m) {
            const day = String(m[0]).replace(
              /^(\d{4})(\d{2})(\d{2})$/,
              "$1-$2-$3"
            );
            if (!selected(p, day)) continue;
            const natural = fixture(m);
            const id = [
              ...(m[10] ? ["f" + m[10]] : []),
              ...(counts.get(natural) === 1 ? [natural] : []),
            ].find(
              (k) => block[k]?.score[0] === m[3] && block[k]?.score[1] === m[4]
            );
            if (!id) continue;
            const doc = block[id],
              sides = [d.t[Number(m[1])], d.t[Number(m[2])]];
            for (const [ref, events] of Object.values(doc.groups)) {
              const [source, url] = doc.sources[ref] ?? [];
              for (const event of events) {
                const [
                  kind,
                  side,
                  time,
                  player,
                  other,
                  period,
                  assist,
                  detail,
                ] = event.map((t) => (t == null ? null : String(t)));
                check(
                  kind && Object.hasOwn(types, kind) && sides[Number(side)]
                );
                if (rows.length >= 85000)
                  throw new ArchiveScope(
                    "Selecciona uma só época ou um intervalo de datas mais curto."
                  );
                rows.push([
                  sides.join(" – "),
                  day,
                  c.n,
                  season,
                  sides[Number(side)],
                  types[kind!],
                  player ?? null,
                  time ?? null,
                  kind === "goal" || kind === "penalty_goal"
                    ? assist || other || null
                    : null,
                  kind === "sub" ? (other ?? null) : null,
                  period ?? null,
                  detail ?? null,
                  source ?? null,
                  url?.startsWith("https://") ? url : null,
                  id,
                  other ?? null,
                ]);
              }
            }
          }
        }
      }
      return {
        rows,
        source: origin(slug) + "/data/fichas/indice.pack",
        note: "Atlas do Futebol · incidências documentadas em fichas que coincidem com o jogo e o resultado. A ausência de registo não prova que o lance não ocorreu. Os desempates têm categorias próprias.",
      };
    }
  );
  return out;
}
