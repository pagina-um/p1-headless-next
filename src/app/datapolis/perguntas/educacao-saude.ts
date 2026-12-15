import { type Cell, type Column, type Entry, type Plan } from "./modelo";

type Read = <T>(slug: string, path: string, timeout?: number) => Promise<T>;
type Data = { rows: Cell[][]; source: string; note: string };
type Adapter = { entry: Entry; read: (p: Plan) => Promise<Data> };
type Series = {
  dates: string[];
  series: {
    label: string;
    id: string;
    group: string;
    values: (number | null)[];
  }[];
};
type Annual = { years: number[] } & Record<
  string,
  { id?: string; dtmn?: string; label: string; totals: (number | null)[] }[]
>;
type Mortality = {
  daily: Series;
  district: Series;
  municipal: Series;
  annual: Annual;
};
type School = {
  n?: number;
  o?: number;
  r?: number;
  s?: number;
  e?: number;
  m?: number;
  ret?: (number | null)[];
  mot?: string;
  flag?: string;
  note?: string;
  global?: number[];
  pds?: number[];
};
type Schools = {
  escolas: Record<string, [string, string, string, string[]]>;
  vias: Record<string, string>;
  nacional: Record<string, Record<string, School>>;
};
const schools = "escolas-em-contexto",
  courses = "atlas-dos-cursos-superiores",
  mortality = "atlas-da-mortalidade",
  urgent = "observatorio-das-urgencias";
const text = (name: string): Column => [name, "text", ""];
const date = (name = "Ano"): Column => [name, "date", ""];
const num = (name: string, unit = "%"): Column => [name, "number", unit];
const measure: Plan["op"][] = [
  "listar",
  "contar",
  "ultimo",
  "minimo",
  "maximo",
  "comparar",
  "diferenca",
];
const records: Plan["op"][] = ["listar", "contar"];
const yn = (n: unknown): number | null => {
  if (n == null) return null;
  if (typeof n !== "number" || !Number.isFinite(n))
    throw Error("Invalid observation");
  return n;
};
const selected = (p: Plan, y: string) =>
  (!p.from || y >= p.from) && (!p.to || y <= p.to + "\uffff");
const check = (ok: boolean) => {
  if (!ok) throw Error("Public source failed verification");
};
const years: Record<string, number[]> = {
  "1c": [1, 2, 3, 4],
  "2c": [5, 6],
  "3c": [7, 8, 9],
  ch: [10, 11, 12],
  prof: [],
};
export function educationHealth(read: Read, origin: (slug: string) => string) {
  const out: Adapter[] = [];
  function add(
    project: string,
    id: string,
    title: string,
    columns: Column[],
    allowed: Plan["op"][],
    load: (p: Plan) => Promise<Data>
  ) {
    out.push({
      entry: {
        project,
        id,
        title,
        columns,
        kind: "table",
        live: "federado",
        allowed,
        terms: columns.map((c) => c[0]).join(" "),
      },
      read: async (p) => {
        const d = await load(p);
        if (
          d.rows.some(
            (r) =>
              r.length !== columns.length ||
              r.some(
                (v, i) =>
                  v !== null &&
                  (columns[i][1] === "number"
                    ? !Number.isFinite(v)
                    : typeof v !== "string")
              )
          )
        )
          throw Error("Invalid public archive " + id);
        return d;
      },
    });
  }
  const meta = "/dados/indice.json";
  add(
    courses,
    "infocursos",
    "InfoCursos · permanência, conclusão e mudança de curso após um ano",
    [
      text("Curso"),
      date("Edição"),
      text("Instituição"),
      text("Unidade orgânica"),
      text("Código do estabelecimento"),
      text("Código do curso"),
      text("Grau"),
      text("Sector"),
      text("Ensino"),
      text("Região"),
      text("Área"),
      text("Anos de ingresso"),
      num("Novos inscritos observados", "alunos"),
      num("Permanência"),
      num("Diplomados"),
      num("Outro curso na instituição"),
      num("Outra instituição"),
      num("Sem inscrição no superior nacional"),
      ["Fonte", "link", ""],
    ],
    measure,
    async (p) => {
      const index = await read<{
        percurso: Record<
          string,
          { ofertas: number; linhas: number; taxas: number; fonte: string }
        >;
      }>(courses, meta);
      const rows: Cell[][] = [];
      for (const [year, v] of Object.entries(index.percurso)) {
        if (!selected(p, year)) continue;
        check(/^\d{4}$/.test(year));
        const b = await read<{
          rows: [
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string,
            string | null,
            string[],
            number | null,
            number | null,
            number | null,
            number | null,
            number | null,
            number | null,
            string | null,
          ][];
        }>(courses, "/dados/percurso/" + year + ".json");
        check(
          b.rows.length === v.ofertas &&
            new Set(b.rows.map((r) => r[0] + "-" + r[1])).size ===
              b.rows.length &&
            b.rows.filter((r) => r[11] !== null).length === v.taxas &&
            b.rows.filter((r) => r[9].length > 0).length === v.linhas
        );
        for (const r of b.rows) {
          const rates = r.slice(11, 16).map(yn);
          check(
            r.length === 17 &&
              ((r[10] ?? 0) > 0
                ? rates.every((n) => n !== null && n >= 0 && n <= 100)
                : rates.every((n) => n === null))
          );
          rows.push([
            r[3],
            year,
            r[5],
            r[2],
            r[0],
            r[1],
            r[4],
            r[6],
            r[7],
            r[8],
            r[16],
            r[9].join(" · ") || null,
            r[10],
            ...rates,
            v.fonte.startsWith("https://") ? v.fonte : null,
          ]);
        }
      }
      return {
        rows,
        source: origin(courses) + meta,
        note: "InfoCursos · uma linha por oferta e edição. O ano de publicação difere do ano de ingresso. A permanência refere-se ao mesmo curso e, desde 2022, ao mesmo estabelecimento. As ofertas sem coorte não têm taxa. As percentagens publicadas podem não somar 100%.",
      };
    }
  );
  const schoolFields = [
    text("Escola"),
    date("Ano de conclusão"),
    text("Concelho"),
    text("Natureza"),
    text("Ciclo ou via"),
    text("Código DGEEC"),
  ];
  const outcomes = [
    num("Amostra de conclusão", "alunos"),
    num("Conclusão"),
    num("Referência"),
    num("Índice de Conclusão em Contexto", "pontos"),
    num("Matriculados", "alunos"),
    text("Edição"),
    text("Motivo de exclusão"),
    text("Nota"),
    num("Amostra de percurso directo", "alunos"),
    num("Percurso directo de sucesso"),
    num("Referência de percurso directo"),
    num("Amostra global profissional", "alunos"),
    num("Conclusão profissional global"),
    num("Referência profissional global"),
  ];
  const schoolPath = "/data/catalogo.json";
  function marks(r: School): Cell[] {
    return [
      r.n ?? null,
      r.o ?? null,
      r.r ?? null,
      r.s ?? null,
      r.m ?? null,
      r.e == null ? null : String(r.e),
      r.mot ?? null,
      r.note ?? null,
      ...[r.pds, r.global].flatMap((a) => [0, 1, 2].map((i) => a?.[i] ?? null)),
    ];
  }
  for (const kind of ["escolas", "retencao", "nacional"]) {
    const retention = kind === "retencao",
      national = kind === "nacional";
    add(
      schools,
      "dgeec-" + kind,
      retention
        ? "Retenção ou desistência por escola, ciclo e ano de escolaridade"
        : national
          ? "Amostras e resultados nacionais por ciclo e ano"
          : "Resultados por escola, incluindo edições sem índice e amostras pequenas",
      [
        ...schoolFields,
        ...(retention
          ? [text("Ano de escolaridade"), num("Retenção ou desistência")]
          : outcomes),
      ],
      records,
      async (p) => {
        const a = await read<Schools>(schools, schoolPath),
          rows: Cell[][] = [];
        for (const k of Object.keys(a.vias)) {
          const book: Record<string, Record<string, School>> = national
            ? { PT: a.nacional[k] }
            : await read(schools, "/data/escolas-" + k + ".json");
          for (const [code, periods] of Object.entries(book)) {
            const [label, town, sector] = national
              ? ["Portugal", null, null]
              : a.escolas[code];
            for (const [year, r] of Object.entries(periods)) {
              if (!selected(p, year)) continue;
              const fields = [label, year, town, sector, a.vias[k], code];
              if (retention) {
                if (!r.ret) continue;
                check(r.ret.length === years[k].length);
                r.ret.forEach((v, i) =>
                  rows.push([...fields, String(years[k][i]) + ".º", v])
                );
              } else rows.push([...fields, ...marks(r)]);
            }
          }
        }
        return {
          rows,
          source: origin(schools) + schoolPath,
          note: "DGEEC · 2024 designa 2023/24. Uma linha pode não ter resultados publicados. As amostras e as regras do índice variam entre ciclos. Este quadro documental não permite ordenar escolas nem deduzir a nacionalidade dos alunos.",
        };
      }
    );
  }
  const sico = "/api/edicao";
  for (const [group, caption, part] of [
    ["age", "grupo etário", "daily"],
    ["region", "região de saúde", "daily"],
    ["district", "distrito ou região autónoma", "district"],
    ["municipality", "concelho", "municipal"],
  ] as const) {
    const weekly = part === "municipal";
    add(
      mortality,
      "sico-" + group,
      "Óbitos por " + caption + (weekly ? " · semanal" : " · diário"),
      [
        text("Grupo ou território"),
        date(weekly ? "Segunda-feira da semana" : "Dia"),
        num("Óbitos", "óbitos"),
        text("Código"),
      ],
      measure,
      async (p) => {
        const data = (await read<Mortality>(mortality, sico))[part],
          rows: Cell[][] = [];
        check(
          !!data &&
            new Set(data.dates).size === data.dates.length &&
            data.dates.every(
              (day, i) =>
                /^\d{4}-\d\d-\d\d$/.test(day) && (!i || day > data.dates[i - 1])
            )
        );
        const series = data.series.filter((t) => t.group === group);
        check(
          series.length > 0 &&
            new Set(series.map((t) => t.id)).size === series.length
        );
        for (const t of series) {
          check(t.values.length === data.dates.length);
          data.dates.forEach((day, i) => {
            if (selected(p, day)) rows.push([t.label, day, t.values[i], t.id]);
          });
        }
        return {
          rows,
          source: origin(mortality) + sico,
          note:
            "DGS · SICO. " +
            (weekly
              ? "Semanas de segunda-feira a domingo, identificadas pela data de início."
              : "Dados diários.") +
            " Valores provisórios sujeitos a revisão. Uma lacuna não significa zero óbitos.",
        };
      }
    );
  }
  for (const [group, title] of [
    ["territories", "concelho de residência"],
    ["areas", "distrito e região autónoma de residência"],
    ["nuts2", "NUTS II de residência"],
    ["ageAllOccurrences", "escalão etário, todas as ocorrências"],
    ["healthRegions", "região de saúde"],
  ]) {
    add(
      mortality,
      "sico-anual-" + group.toLowerCase(),
      "Óbitos anuais por " + title,
      [
        text("Território ou grupo"),
        date(),
        num("Óbitos", "óbitos"),
        text("Código"),
      ],
      measure,
      async (p) => {
        const d = (await read<Mortality>(mortality, sico)).annual,
          rows: Cell[][] = [];
        for (const s of d[group]) {
          check(s.totals.length === d.years.length);
          d.years.forEach((y, i) => {
            if (selected(p, String(y)))
              rows.push([
                s.label,
                String(y),
                s.totals[i],
                s.id ?? s.dtmn ?? null,
              ]);
          });
        }
        return {
          rows,
          source: origin(mortality) + sico,
          note:
            "DGS · SICO. Série anual por " +
            title +
            ". Não somar os totais às suas parcelas. A residência localizada pode não abranger todas as ocorrências.",
        };
      }
    );
  }
  const current = async () => {
    const { version } = await read<{ version: string }>(
      urgent,
      "/data/current.json"
    );
    check(/^[a-f0-9]{20}$/.test(version));
    return "/data/v/" + version + "/";
  };
  const daily: [string, string, string][] = [
    ["episodios", "Episódios", "episódios"],
    ["vermelho", "Vermelha", "episódios"],
    ["laranja", "Laranja", "episódios"],
    ["amarelo", "Amarela", "episódios"],
    ["internamentos", "Internamentos", "episódios"],
    ["abandonos", "Abandonos", "episódios"],
    ["permanencia_6h", "Permanência ≥ 6 h", "episódios"],
  ];
  add(
    urgent,
    "sns-nacional",
    "Urgências · actividade nacional diária e prioridades de Manchester",
    [
      text("Território"),
      date("Dia"),
      ...daily.map(([, label, u]) => num(label, u)),
      text("Cobertura"),
      num("Serviços com episódios", "serviços"),
      num("Serviços com linha", "serviços"),
      num("Verde", "episódios"),
      num("Azul", "episódios"),
      num("Branca", "episódios"),
      num("Sem triagem", "episódios"),
      num("Pólos com episódios", "pólos"),
    ],
    measure,
    async (p) => {
      const dir = await current(),
        core = await read<{
          national: Record<string, Cell | boolean>[];
          sdm: { days: number };
        }>(urgent, dir + "core.json");
      check(
        core.national.length === core.sdm.days &&
          core.national.every((r) =>
            [
              ...daily.map(([k]) => k),
              "verde",
              "azul",
              "branco",
              "sem_triagem",
              "polos_com_episodios",
              "servicos_com_episodios",
              "servicos_com_linha",
            ].every((k) => Object.hasOwn(r, k))
          ) &&
          new Set(core.national.map((r) => r.data)).size ===
            core.national.length
      );
      const rows = core.national
        .filter((r) => selected(p, String(r.data)))
        .map((r) => [
          "Portugal",
          String(r.data),
          ...daily.map(([key]) => yn(r[key])),
          r.parcial ? "Parcial" : "Sem indicação de parcialidade",
          yn(r.servicos_com_episodios),
          yn(r.servicos_com_linha),
          ...[
            "verde",
            "azul",
            "branco",
            "sem_triagem",
            "polos_com_episodios",
          ].map((k) => yn(r[k])),
        ]);
      return {
        rows,
        source: origin(urgent) + dir + "core.json",
        note: "SNS · totais diários nacionais e registos por prioridade. Verifica a cobertura antes de comparar os dias. Os tempos de espera constam do quadro por serviço.",
      };
    }
  );
  const fields = [
    ["total", "Total"],
    ["general", "Geral"],
    ["pediatric", "Pediátrica"],
    ["obstetric", "Obstétrica"],
    ["psychiatric", "Psiquiátrica"],
    ["red", "Vermelha"],
    ["orange", "Laranja"],
    ["yellow", "Amarela"],
    ["green", "Verde"],
    ["blue", "Azul"],
    ["white", "Branca"],
    ["untriaged", "Sem triagem"],
  ];
  // The national export only contains totals. Never infer a national breakdown
  // from reporting institutions, or add totals to their component measures.
  function monthly(
    id: string,
    title: string,
    file: string,
    entity: string | null,
    layout: [string, Column][],
    note: string
  ) {
    add(
      urgent,
      id,
      title,
      [
        text(
          entity === "provider"
            ? "Prestador"
            : entity
              ? "Entidade"
              : "Território"
        ),
        date("Mês"),
        ...layout.map(([, c]) => c),
      ],
      measure,
      async (p) => {
        const path = (await current()) + file + ".json",
          d = await read<{ columns: string[]; rows: Cell[][] }>(urgent, path);
        const names = d.columns,
          month = names.indexOf("month"),
          owner = entity ? names.indexOf(entity) : -1,
          indices = layout.map(([k]) => names.indexOf(k));
        check(
          month >= 0 &&
            (!entity || owner >= 0) &&
            indices.every((i) => i >= 0) &&
            new Set(names).size === names.length
        );
        const seen = new Set<string>();
        const rows: Cell[][] = [];
        for (const row of d.rows) {
          const date = row[month],
            label = entity ? row[owner] : "Portugal";
          if (
            row.length !== names.length ||
            typeof date !== "string" ||
            !/^\d{4}-(0[1-9]|1[0-2])$/.test(date) ||
            typeof label !== "string" ||
            !label.trim()
          )
            throw Error("Invalid monthly emergency report");
          const key = JSON.stringify([date, label]);
          check(!seen.has(key));
          seen.add(key);
          if (!selected(p, date)) continue;
          rows.push([
            label,
            date,
            ...indices.map((i, j) =>
              layout[j][1][1] === "number" ? yn(row[i]) : row[i]
            ),
          ]);
        }
        return { rows, source: origin(urgent) + path, note };
      }
    );
  }
  monthly(
    "sns-mensal",
    "Urgências em Portugal · total mensal e cobertura",
    "mensal-nacional",
    null,
    [
      ["total", num("Total", "episódios")],
      ["yearToDate", num("Acumulado desde Janeiro", "episódios")],
      ["observedEntities", num("Entidades com valor mensal", "entidades")],
      ["sourceEntities", num("Entidades na fonte", "entidades")],
    ],
    "DE-SNS · só existe total mensal quando todas as entidades da fonte comunicam um valor. Não somar acumulados."
  );
  monthly(
    "sns-entidades",
    "Urgências por entidade, tipologia e prioridade de Manchester",
    "mensal",
    "entity",
    [
      ...fields.map(([k, label]): [string, Column] => [
        k,
        num(label, "episódios"),
      ]),
      ["region", text("Região")],
    ],
    "DE-SNS · cada linha representa uma entidade num mês. Tipologia e prioridade são distribuições distintas. Não se pode atribuir uma cor a uma tipologia. As células vazias não contam como zero."
  );
  monthly(
    "sns-social",
    "Sector social · urgências, SAP e CAC por prestador",
    "social",
    "provider",
    [
      ["episodes", num("Urgências, SAP e CAC", "atendimentos")],
      ["region", text("Região")],
    ],
    "ACSS · prestadores com contrato de gestão ou acordo de cooperação para o SNS. A série inclui serviços de atendimento permanente e centros de atendimento clínico. Não somar às urgências hospitalares."
  );
  monthly(
    "sns-gravida",
    "Linha SNS Grávida · triagens e orientação por ULS",
    "gravida",
    "entity",
    [
      ["triaged", num("Triagens", "triagens")],
      ["emergencyDept", num("Urgência", "orientações")],
      ["selfcare", num("Autocuidados", "orientações")],
      ["primaryCare", num("Cuidados primários", "orientações")],
      [
        "hospitalConsultation",
        num("Consulta aberta hospitalar", "orientações"),
      ],
      ["inem", num("INEM", "orientações")],
    ],
    "SPMS e SNS 24 · chamadas triadas e respectiva orientação. O encaminhamento não comprova a comparência no serviço de urgência."
  );
  return out;
}
