import { createHash } from "node:crypto";
import { type Cell, type Column, type Entry, type Plan, fold } from "./modelo";

const project = "atlas-imigracao";
const origin = "https://atlas-imigracao-pagina-um.pav-1969.chatgpt.site/dados/";
const releases =
  "https://raw.githubusercontent.com/pagina-um/p1-headless-next/dados-atlas-imigracao/";
const readOnly: Plan["op"][] = ["listar", "contar"];
const measures: Plan["op"][] = [
  ...readOnly,
  "ultimo",
  "maximo",
  "minimo",
  "comparar",
  "diferenca",
];
type Adapter = {
  entry: Entry;
  read: (p: Plan) => Promise<{ rows: Cell[][]; source: string; note: string }>;
};
type Reader = <T>(slug: string, path: string, timeout?: number) => Promise<T>;
type Pack = {
  schema: number;
  base: string;
  updated: string;
  files: Record<string, string>;
};
type Series = Record<string, number | null>;
type Topic = {
  id: string;
  title: string;
  columns: string[];
  rows: Cell[][];
  note?: string;
  units?: string[];
};
type Category = { code: string; label: string };
type Matrix = {
  categories: Category[];
  values: Record<string, (number | null)[]>;
  indicator: string;
  flags: Record<string, Record<string, string>>;
};
type Territory = {
  code: string;
  name: string;
  district: string;
  region: string;
  subregion: string;
  island: string | null;
  series: Record<string, Series>;
  nationalities: Record<string, Series>;
};
type Geo = {
  municipalities: Territory[];
  nationalSeries: Record<string, Series>;
  nationalities: Record<string, { label: string }>;
  metadata: {
    series: Record<
      string,
      { label: string; definition: string; source: string; unit: string }
    >;
  };
};
type CountryBook = {
  indicadores: Record<
    string,
    {
      nome: string;
      tema: string;
      nota: string;
      unidade: string;
      fonte: string;
      periodicidade: string;
      observacoes: number;
    }
  >;
  periodos: Record<string, string[]>;
  series: Record<string, Record<string, (number | null)[]>>;
  nacionalidades: Record<string, string>;
  agregados: Record<string, string>;
  flags: Record<string, Record<string, Record<string, string>>>;
};
const txt = (label: string): Column => [label, "text", ""];
const dt = (name = "Ano"): Column => [name, "date", ""];
const amount = (name = "Valor", unit = "pessoas"): Column => [
  name,
  "number",
  unit,
];

const paths = [
  "paises",
  "territorio",
  "aima-incm",
  "emprego",
  "escolas",
  "iefp",
  "nascimentos",
  "revisoes",
  "fami",
  "remessas",
  "origens-nacionais",
  "censos",
  "censos-freguesias",
  "seguranca-social",
];
const memory = new Map<string, Promise<unknown>>();
let release: Promise<Pack> | undefined,
  expires = 0;
function edition() {
  if (!release || Date.now() > expires) {
    expires = Date.now() + 300000;
    release = (async () => {
      const r = await fetch(releases + "edicao.json", {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) throw Error("Unavailable Atlas release");
      const p: Pack = await r.json();
      if (
        p.schema !== 1 ||
        p.base !== "imigracao-2026-12-v1" ||
        !/^\d{4}-\d\d-\d\d$/.test(p.updated) ||
        !Object.values(p.files).every((s) => /^[a-f0-9]{64}$/.test(s))
      )
        throw Error("Incompatible Atlas release");
      memory.clear();
      return p;
    })().catch((e) => {
      expires = 0;
      throw e;
    });
  }
  return release;
}
async function load<T>(name: string, pack: Pack, reader: Reader): Promise<T> {
  if (!paths.includes(name)) throw Error("Unregistered Atlas source");
  const sha = pack.files[name],
    key = name + "-" + (sha ?? pack.updated);
  if (!memory.has(key))
    memory.set(
      key,
      (async () => {
        if (!sha) return reader(project, "/dados/" + name + ".json");
        const res = await fetch(releases + "packs/" + sha + ".json", {
          redirect: "error",
          cache: "no-store",
          signal: AbortSignal.timeout(10000),
        });
        if (!res.ok) throw Error("Missing Atlas file");
        const bytes = Buffer.from(await res.arrayBuffer());
        if (
          bytes.length > 16000000 ||
          createHash("sha256").update(bytes).digest("hex") !== sha
        )
          throw Error("Atlas edition changed");
        return JSON.parse(bytes.toString("utf8"));
      })().catch((e) => {
        memory.delete(key);
        throw e;
      })
    );
  return (await memory.get(key)) as T;
}
export async function socialBook<T>(reader: Reader): Promise<T> {
  return load<T>("seguranca-social", await edition(), reader);
}
const ordinary = [
  "emprego",
  "escolas",
  "iefp",
  "nascimentos",
  "aima-incm",
  "revisoes",
];
let cached: { pack: Pack; items: Promise<Adapter[]> } | undefined;
export async function migration(reader: Reader): Promise<Adapter[]> {
  const pack = await edition();
  if (cached?.pack !== pack) {
    cached = {
      pack,
      items: build(pack, reader).catch((e) => {
        cached = undefined;
        throw e;
      }),
    };
  }
  return cached.items;
}
async function build(pack: Pack, reader: Reader) {
  const read = <T>(name: string) => load<T>(name, pack, reader);
  const items: Adapter[] = [];
  function add(
    file: string,
    id: string,
    title: string,
    columns: Column[],
    loadRows: () => Cell[][] | Promise<Cell[][]>,
    note = "",
    ops = readOnly
  ) {
    const key = "atlas-" + id;
    if (
      !/^[a-zA-Z0-9_-]{1,98}$/.test(key) ||
      items.some((a) => a.entry.id === key) ||
      !title ||
      !columns.length ||
      columns.length > 41
    )
      throw Error("Invalid Atlas schema");
    const sha = pack.files[file];
    const source = sha
      ? releases + "packs/" + sha + ".json"
      : origin + file + ".json";
    items.push({
      entry: {
        project,
        id: key,
        title,
        columns,
        kind: "table",
        live: "federado",
        allowed: ops,
        terms: "Imigração " + columns.map((c) => c[0]).join(" "),
      },
      read: async () => {
        const rows = await loadRows();
        if (!rows.length) throw Error("Empty Atlas dataset");
        for (const r of rows)
          if (
            r.length !== columns.length ||
            r.some(
              (v, i) =>
                v !== null &&
                (columns[i][1] === "number"
                  ? !Number.isFinite(v)
                  : typeof v !== "string")
            )
          )
            throw Error("Invalid Atlas row " + key);
        return {
          rows,
          source,
          note: [
            "Atlas da Imigração · edição " +
              pack.updated +
              (sha ? " · SHA-256 " + sha.slice(0, 16) : ""),
            note,
            "Não somar categorias sobrepostas. As células vazias não são zeros.",
          ]
            .filter(Boolean)
            .join(" · "),
        };
      },
    });
  }
  const [geo, countries, ...books] = await Promise.all([
    read<Geo>("territorio"),
    read<CountryBook>("paises"),
    ...ordinary.map((k) => read<{ tables: Topic[] }>(k)),
  ] as const);
  const names = new Map(geo.municipalities.map((m) => [m.code, m.name]));
  for (const [index, b] of Array.from(books.entries())) {
    const file = ordinary[index];
    for (const t of b.tables) {
      const columns: Column[] = t.columns.map((label, j) => {
        const values = t.rows.map((r) => r[j]).filter((x) => x != null);
        if (
          /^(ano|ano lectivo|ano no ine|mes|data do saldo|data)$/.test(
            fold(label)
          ) &&
          values.every((x) => /^\d{4}(-\d\d(-\d\d)?|\/\d\d)?$/.test(String(x)))
        )
          return dt(label);
        if (
          values.length &&
          values.every((v) => Number.isFinite(v)) &&
          !/^(ano|codigo|cae)/.test(fold(label))
        ) {
          const unit =
            t.units?.[j] ||
            (label.includes("%")
              ? "%"
              : label.includes("€")
                ? "€"
                : file === "nascimentos"
                  ? "nados-vivos"
                  : file === "escolas"
                    ? "alunos"
                    : ["emprego", "iefp"].includes(file)
                      ? "pessoas"
                      : "");
          return amount(label, unit);
        }
        return txt(label);
      });
      const first =
        file === "iefp" ? 8 : columns.findIndex((c) => c[1] === "text");
      const order = columns.map((_, j) => j);
      if (first > 0) order.unshift(...order.splice(first, 1));
      const schema = order.map((j) => columns[j]);
      if (file === "nascimentos") schema.unshift(txt("Concelho"));
      add(
        file,
        file + "-" + t.id,
        t.title,
        schema,
        () =>
          t.rows.map((r) => {
            const row = order.map((j) =>
              r[j] === null || columns[j][1] === "number" ? r[j] : String(r[j])
            );
            if (file === "nascimentos")
              row.unshift(names.get(String(r[1])) ?? String(r[1]));
            return row;
          }),
        t.note,
        ["iefp", "nascimentos"].includes(file) ? measures : readOnly
      );
    }
  }
  for (const [key, def] of Object.entries(geo.metadata.series)) {
    add(
      "territorio",
      "territorio-" + key.toLowerCase(),
      def.label + " · território",
      [
        txt("Território"),
        dt(),
        amount(def.label, def.unit),
        txt("Nível territorial"),
        txt("Código"),
        txt("Distrito"),
        txt("Região"),
        txt("Sub-região"),
        txt("Ilha"),
      ],
      () => {
        const rows: Cell[][] = [];
        for (const [y, n] of Object.entries(geo.nationalSeries[key] ?? {}))
          rows.push(["Portugal", y, n, "País", "PT", null, null, null, null]);
        for (const m of geo.municipalities)
          for (const [y, n] of Object.entries(m.series[key] ?? {}))
            rows.push([
              m.name,
              y,
              n,
              "Concelho",
              m.code,
              m.district,
              m.region,
              m.subregion,
              m.island,
            ]);
        return rows;
      },
      def.source + " · " + def.definition,
      measures
    );
  }
  add(
    "territorio",
    "nacionalidades-concelhos",
    "Estrangeiros com estatuto legal de residente por concelho e nacionalidade",
    [
      txt("Concelho"),
      dt(),
      amount("Residentes"),
      txt("Nacionalidade"),
      txt("Código do concelho"),
      txt("Código de origem"),
    ],
    () => {
      const rows: Cell[][] = [];
      for (const m of geo.municipalities)
        for (const [country, series] of Object.entries(m.nationalities))
          for (const [year, n] of Object.entries(series))
            rows.push([
              m.name,
              year,
              n,
              geo.nationalities[country]?.label ?? country,
              m.code,
              country,
            ]);
      return rows;
    },
    "Nacionalidades individualizadas no Atlas.",
    measures
  );
  for (const [key, t] of Object.entries(countries.indicadores)) {
    if (
      t.observacoes === 0 &&
      !Object.values(countries.series).some((r) => r[key])
    )
      continue;
    add(
      "paises",
      "pais-" + key,
      t.nome + " · " + t.tema + " · " + t.periodicidade,
      [
        txt("Nacionalidade ou grupo"),
        dt("Período"),
        amount(t.nome, t.unidade),
        txt("Código"),
        txt("Categoria"),
        txt("Sinal da fonte"),
      ],
      () => {
        const rows: Cell[][] = [],
          years = countries.periodos[key];
        for (const [code, group] of Object.entries(countries.series)) {
          const vals = group[key];
          if (!vals) continue;
          if (vals.length !== years.length)
            throw Error("Mismatched country series");
          vals.forEach((v, i) =>
            rows.push([
              countries.nacionalidades[code] ??
                countries.agregados[code] ??
                code,
              years[i],
              v,
              code,
              countries.nacionalidades[code] ? "Nacionalidade" : "Agregado",
              countries.flags?.[code]?.[key]?.[String(i)] ?? null,
            ])
          );
        }
        return rows;
      },
      t.fonte + " · " + t.nota,
      measures
    );
  }
  for (const frequency of ["A", "M"])
    for (const flow of ["enviadas", "recebidas", "saldo"]) {
      add(
        "remessas",
        "remessas-" + flow + "-" + frequency.toLowerCase(),
        (flow === "saldo" ? "Saldo de remessas" : "Remessas " + flow) +
          " · " +
          (frequency === "A" ? "anual" : "mensal"),
        [
          txt("País"),
          dt("Período"),
          amount("Remessas", "milhões de euros"),
          txt("Código"),
          txt("Âmbito"),
          txt("Série"),
        ],
        async () => {
          const book = await read<{
            series: {
              partner: string;
              id: number;
              partnerId: string;
              scope: string;
              flow: string;
              frequency: string;
              points: [string, number | null][];
            }[];
          }>("remessas");
          return book.series
            .filter((t) => t.frequency === frequency && t.flow === flow)
            .flatMap((t) =>
              t.points.map(([y, n]) => [
                t.partner,
                y,
                n,
                String(t.partnerId),
                t.scope,
                String(t.id),
              ])
            );
        },
        "Banco de Portugal. Os totais publicados incluem os países individualizados.",
        measures
      );
    }
  add(
    "origens-nacionais",
    "nacionalidades-ine",
    "População residente por nacionalidade e grupo de origem · INE 0006029",
    [
      txt("Nacionalidade ou grupo"),
      dt(),
      amount("Residentes"),
      txt("Código"),
      txt("Categoria"),
    ],
    async () => {
      type ByCode = Record<string, { label: string; values: Series }>;
      const a = await read<{ countries: ByCode; categories: ByCode }>(
        "origens-nacionais"
      );
      return [a.countries, a.categories].flatMap((data, i) =>
        Object.entries(data).flatMap(([k, r]) =>
          Object.entries(r.values).map(([y, n]) => [
            r.label,
            y,
            n,
            k,
            i ? "Agregado" : "Nacionalidade",
          ])
        )
      );
    },
    "INE · valores em 31 de Dezembro. Mudança de método em 2021.",
    measures
  );
  add(
    "fami",
    "fami-operacoes",
    "FAMI 2030 · operações, beneficiários e financiamento",
    [
      txt("Operação"),
      dt("Início"),
      txt("Código"),
      txt("Beneficiários"),
      amount("Aprovado", "€"),
      amount("Pago", "€"),
      amount("Custo total", "€"),
      amount("Elegível", "€"),
      amount("Taxa de co-financiamento", "%"),
      txt("Estado"),
      txt("Regiões"),
      txt("Sub-regiões"),
      txt("Concelhos"),
      txt("Freguesias"),
      txt("Fim previsto"),
      txt("Fim efectivo"),
      txt("Objectivo"),
      txt("Aviso"),
      txt("Intervenção"),
      txt("Finalidade"),
      txt("Resultados previstos"),
      txt("Resultados obtidos"),
    ],
    async () => {
      const a = await read<{
        operations: (Record<string, Cell | string[]> & {
          beneficiaries: { name: string }[];
        })[];
      }>("fami");
      return a.operations.map((r) =>
        [
          r.title,
          r.start,
          r.code,
          r.beneficiaries.map((b) => b.name).join(" · "),
          r.approved,
          r.paid,
          r.total,
          r.eligible,
          r.cofinancing,
          r.status,
          r.region,
          r.subregion,
          r.municipalities,
          r.parishes,
          r.end,
          r.actualEnd,
          r.objective,
          r.call,
          r.intervention,
          r.purpose,
          r.expected,
          r.achieved,
        ].map((v) => (Array.isArray(v) ? v.join(" · ") : (v ?? null)))
      );
    },
    "Uma linha por operação, independentemente do número de beneficiários. O ano refere-se ao início.",
    measures
  );
  addCensus(read, add);
  return items;
}
type Add = (
  file: string,
  id: string,
  title: string,
  columns: Column[],
  loadRows: () => Cell[][] | Promise<Cell[][]>,
  note?: string,
  ops?: Plan["op"][]
) => void;
type Census = {
  measures: Record<string, Record<string, Matrix>>;
  municipalNames: Record<string, string>;
  nationalProfiles: Record<
    string,
    Record<
      string,
      {
        ages: Category[];
        sexes: string[];
        values: Record<string, (number | null)[][]>;
      }
    >
  >;
  parishes: Record<string, Cell[][]>;
  parishes2011: Record<string, Cell[][]>;
};
function addCensus(read: <T>(name: string) => Promise<T>, add: Add) {
  for (const [key, field] of [
    ["nationality", "Nacionalidade"],
    ["birthplace", "Naturalidade"],
  ]) {
    const fields = [
      txt("Território"),
      dt(),
      txt(field),
      amount("Residentes"),
      txt("Código territorial"),
      txt("Código de origem"),
      txt("Indicador"),
      txt("Sinal da fonte"),
    ];
    const flatten = (
      m: Matrix,
      y: string,
      labels: Record<string, string>,
      area?: Map<string, string>
    ) => {
      const rows: Cell[][] = [];
      for (const [code, vs] of Object.entries(m.values)) {
        if (vs.length !== m.categories.length)
          throw Error("Census categories changed");
        vs.forEach((v, i) => {
          const c = m.categories[i];
          const row: Cell[] = [
            labels[code] ?? code,
            y,
            c.label,
            v,
            code,
            c.code,
            m.indicator,
            m.flags?.[code]?.[String(i)] ?? null,
          ];
          if (area) row.push(area.get(code) ?? null);
          rows.push(row);
        });
      }
      return rows;
    };
    add(
      "censos",
      "censos-" + key,
      "Censos · " + field + " por concelho e país",
      fields,
      async () => {
        const c = await read<Census>("censos");
        return Object.entries(c.measures[key]).flatMap(([y, m]) =>
          flatten(m, y, c.municipalNames)
        );
      },
      "INE. Os agregados geográficos e os países de origem não são aditivos."
    );
    add(
      "censos",
      "censos-perfil-" + key,
      "Censos · " + field + " por grupo etário e sexo em Portugal",
      [
        txt(field),
        dt(),
        txt("Grupo etário"),
        txt("Sexo"),
        amount("Residentes"),
        txt("Código de origem"),
      ],
      async () => {
        const c = await read<Census>("censos");
        const rows: Cell[][] = [];
        for (const [year, p] of Object.entries(c.nationalProfiles[key])) {
          const labels = new Map(
            c.measures[key][year].categories.map((cat) => [cat.code, cat.label])
          );
          for (const [code, byAge] of Object.entries(p.values)) {
            if (byAge.length !== p.ages.length)
              throw Error("Incomplete age profile");
            byAge.forEach((bySex, i) => {
              if (bySex.length !== p.sexes.length)
                throw Error("Incomplete sex profile");
              bySex.forEach((v, j) =>
                rows.push([
                  labels.get(code) ?? code,
                  year,
                  p.ages[i].label,
                  (
                    { T: "Total", "1": "Homens", "2": "Mulheres" } as Record<
                      string,
                      string
                    >
                  )[p.sexes[j]] ?? p.sexes[j],
                  v,
                  code,
                ])
              );
            });
          }
        }
        return rows;
      },
      "INE. Inclui os totais por idade e sexo."
    );
    add(
      "censos-freguesias",
      "freguesias-" + key,
      "Censos · " + field + " por freguesia",
      [...fields, txt("Código do concelho")],
      async () => {
        const c = await read<{
          editions: Record<
            string,
            {
              year: number;
              measures: Record<string, Matrix>;
              parishes: Record<string, [string, string][]>;
            }
          >;
        }>("censos-freguesias");
        return Object.values(c.editions).flatMap((d) => {
          const names: Record<string, string> = {},
            area = new Map<string, string>();
          for (const [code, parishes] of Object.entries(d.parishes))
            for (const [id, n] of parishes) {
              names[id] = n;
              area.set(id, code);
            }
          return flatten(d.measures[key], String(d.year), names, area);
        });
      },
      "INE · Censos de 2021 segundo a geografia de 2025. Escolhe a freguesia pelo código quando o nome se repete."
    );
  }
  add(
    "censos",
    "censos-freguesias",
    "Censos · residentes estrangeiros e nascidos no estrangeiro por freguesia",
    [
      txt("Freguesia"),
      dt(),
      txt("Código"),
      txt("Concelho"),
      amount("Estrangeiros", "%"),
      amount("Homens estrangeiros", "%"),
      amount("Mulheres estrangeiras", "%"),
      amount("Residentes"),
      amount("Estrangeiros"),
      amount("Homens estrangeiros"),
      amount("Mulheres estrangeiras"),
      amount("Nascidos no estrangeiro"),
      amount("Homens nascidos no estrangeiro"),
      amount("Mulheres nascidas no estrangeiro"),
    ],
    async () => {
      const c = await read<Census>("censos");
      return [c.parishes2011, c.parishes].flatMap((data, i) =>
        Object.entries(data).flatMap(([code, parishes]) =>
          parishes.map((r) => [
            r[1],
            i ? "2021" : "2011",
            r[0],
            c.municipalNames[code] ?? code,
            ...r.slice(2),
            ...(i ? [] : [null, null, null]),
          ])
        )
      );
    },
    "As fronteiras das freguesias podem diferir nos dois recenseamentos. As medidas de naturalidade não estão disponíveis neste quadro em 2011."
  );
}
