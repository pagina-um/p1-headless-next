import { getCatalogue, getDatum } from "./dados";
import { fold } from "./modelo";
import { GET, POST } from "./route";
import { planSchema, resolvePlan } from "./resolver";
import { normalDates, securityQuestion } from "./territorio";
import { PROJECTOS } from "@/projectos/registry";
jest.mock("ai", () => ({}));
const year = { from: "2024", to: "2024", years: ["2024"] };
test("distinguishes civil periods, administrative levels, categories and units", () => {
  expect(normalDates("a 2 de Março de 2024")).toBe("a 2024-03-02");
  expect(normalDates("entre Setembro de 2025 e 11/12/2026")).toBe(
    "entre 2025-09 e 2026-12-11"
  );
  const p = securityQuestion(
    "Quantos crimes foram registados no concelho de Lisboa em 2024?",
    year
  );
  expect(p?.filters.map((f) => f.value)).toEqual([
    "lisboa",
    "Total",
    "Município",
  ]);
  expect(p?.id).toBe("municipios-599-2024");
  expect(
    securityQuestion("Qual a taxa de criminalidade de Portugal em 2024?", year)
      ?.id
  ).toBe("municipios-995-2024");
  expect(() =>
    securityQuestion("Quantos crimes no distrito de Lisboa em 2024?", year)
  ).toThrow();
  expect(() =>
    securityQuestion("Quantos crimes de corrupção em Lisboa em 2024?", year)
  ).toThrow();
  expect(() =>
    securityQuestion("Quantos crimes em Lisboa em Março de 2024?", {
      from: "2024-03",
      to: "2024-03",
      years: ["2024-03"],
    })
  ).toThrow();
});
const enabled =
  process.env.DATAPOLIS_PUBLIC_SOURCE_SMOKE === "1" ||
  (process.env.VERCEL_ENV === "preview" &&
    [
      "fix/datapolis-perguntas-fontes",
      "fix/datapolis-imigracao-arquivos",
      "fix/datapolis-educacao-saude",
      "fix/datapolis-urgencias-fontes",
      "fix/datapolis-classes-arquivo",
    ].includes(process.env.VERCEL_GIT_COMMIT_REF ?? ""));
const real = enabled ? test : test.skip;
type Case = [string, string, (string | number)?, number?];
const security = "atlas-da-seguranca";
const cases: Case[] = [
  ["municipios-em-contas", "Quantos concelhos no Municípios em Contas?", 308],
  ["saude-as-claras", "Quantas contribuições constam do Saúde às Claras em 2025?", undefined, 1],
  ["os-interesses-do-poder", "Quantas fichas constam de Os Interesses do Poder?"],
  ["os-interesses-do-poder", "Quantas declarações nos Interesses do Poder?"],
  ["quem-manda-nas-empresas", "Quantos registos com endereço legal em Portugal na GLEIF?"],
  ["farmaceuticas-imprensa", "Quanto declararam as farmacêuticas a empresas de comunicação social em 2016?", undefined, 2],
  ["farmaceuticas-imprensa", "Quanto foi declarado a participantes na base Farmacêuticas & Imprensa em 2016?", undefined, 3],
  ["farmaceuticas-imprensa", "Quantas sessões de media training em 2022?"],
  ["farmaceuticas-imprensa", "Quantas fichas de podcasts na base Farmacêuticas e Imprensa?"],
  ["farmaceuticas-imprensa", "Quantas declarações na base Farmacêuticas e Imprensa?", undefined, 1],
  ["ensaios-clinicos-portugal", "Quantos ensaios clínicos com centros em Portugal?", undefined, 1],
  ["ensaios-clinicos-portugal", "Quantos ensaios clínicos tiveram início em 2025?", undefined, 1],
  ["observatorio-de-farmacovigilancia", "Quantos medicamentos constam do Observatório de Farmacovigilância?"],
  ["observatorio-de-farmacovigilancia", "Quantas notificações recebeu o Infarmed em 2025?", 12349, 1],
  ["palavra-de-governo", "Quantos programas de governo constam do Palavra de Governo?"],
  ["governantes-e-as-suas-redes", "Quantos governantes estão no arquivo Governantes e as suas redes?"],
  ["fora-de-ordem", "Quantos registos no Fora de Ordem?"],
  [
    "liberdade-de-imprensa",
    "Quantas ocorrências estão registadas no Observatório da Liberdade de Imprensa?",
  ],
  ["quem-vive-dos-fundos-europeus", "Quantos contratos públicos do PRR?"],
  ["quem-vive-dos-fundos-europeus", "Quanto foi pago no PRR?"],
  ["empresas-em-rede", "Quantos actos societários no Empresas em Rede?"],
  ["a-agua-que-bebemos", "Qual a percentagem de água segura em Portugal continental em 2025?", 98.84, 1],
  ["a-agua-que-bebemos", "Qual a percentagem de água segura no concelho de Fornos de Algodres em 2025?", 4.99, 1],
  ["atlas-incendios-rurais", "Quantos incêndios rurais houve em Portugal continental em 2025?", 8249, 1],
  ["atlas-incendios-rurais", "Qual foi a área ardida em incêndios rurais em 2025?", 270664.616407, 2],
  ["o-estado-compra", "Quantos contratos públicos foram publicados em 2025?"],
  ["o-estado-compra", "Qual o preço contratual dos contratos públicos em 2025?"],
  [
    "memoria-economica-portugal",
    "Confere o PIB a preços correntes nas duas Memórias em 2025.",
  ],
  ["casos-de-politica", "Quantas fichas documentais no Casos de Política?"],
  ["casos-de-politica", "Quantos registos no Casos de Política?"],
  ["natal-em-contas", "Quantas pistas em apuramento no Natal em Contas?"],
  ["natal-em-contas", "Quantos registos no Natal em Contas?"],
  [
    "observatorio-das-urgencias",
    "Quantos episódios de urgência com prioridade laranja houve em Portugal em 10 de Outubro de 2026?",
  ],
  [
    "observatorio-das-urgencias",
    "Quantos registos mensais de urgências por entidade em 2025?",
  ],
  [
    "observatorio-das-urgencias",
    "Quantos registos de urgências no sector social em 2025?",
  ],
  [
    "observatorio-das-urgencias",
    "Quantos registos da Linha SNS Grávida em 2025?",
  ],
  [
    "atlas-da-mortalidade",
    "Em que dia de 2021 morreram mais pessoas no distrito de Lisboa?",
    201,
    2,
  ],
  [
    "atlas-da-mortalidade",
    "Em que dia de 2021 morreram mais pessoas com 85 ou mais anos em Portugal?",
    370,
    2,
  ],
  [
    "atlas-da-mortalidade",
    "Em que semana de 2021 morreram mais pessoas no concelho de Lisboa?",
  ],
  [
    "atlas-da-mortalidade",
    "Quantos óbitos de residentes houve no concelho de Lisboa em 2025 segundo o SICO?",
    6577,
    2,
  ],
  [
    "atlas-dos-cursos-superiores",
    "Quantas ofertas no InfoCursos em 2026?",
    6289,
  ],
  [
    "atlas-dos-cursos-superiores",
    "Qual foi a taxa de permanência no curso 9078 do estabelecimento 0502 em 2026?",
    87.7,
    13,
  ],
  [
    "escolas-em-contexto",
    "Quantos registos de retenção ou desistência nas escolas em 2024?",
    21233,
  ],
  [
    "observatorio-das-urgencias",
    "Quantos episódios de urgência houve em Portugal em 10 de Outubro de 2026?",
  ],
  [
    "observatorio-das-urgencias",
    "Quantos episódios de urgência houve em Portugal em Outubro de 2025?",
  ],
  [
    "atlas-imigracao",
    "Quantos residentes estrangeiros havia no concelho de Lisboa em 2025 segundo a AIMA?",
    200073,
    2,
  ],
  [
    "atlas-imigracao",
    "Quantos residentes de nacionalidade do Brasil havia em Portugal em 2025 segundo o INE?",
    574195,
    2,
  ],
  ["atlas-imigracao", "Quantas operações do FAMI 2030?"],
  ["atlas-associacoes-ambiente", "Quantas associações de ambiente?"],
  [
    "atlas-associacoes-ambiente",
    "Quantas subvenções da ADPM no Forum Ambiente?",
  ],
  [
    "atlas-associacoes-ambiente",
    "Quantas notícias sobre a ADPM no Forum Ambiente?",
  ],
  ["pareceres-cada", "Quantos pareceres da CADA sobre saúde em 2025?"],
  [
    "deliberacoes-erc",
    "Quantas deliberações da ERC sobre rigor informativo em 2025?",
  ],
  ["corpus", "Quantos relatórios públicos do CORPUS?"],

  [
    security,
    "Quantos crimes foram registados no concelho de Lisboa em 2024?",
    30853,
    5,
  ],
  [
    security,
    "Quantos crimes foram registados no município do Porto em 2024?",
    15310,
    5,
  ],
  [
    security,
    "Compara os crimes registados em Lisboa e no Porto em 2024",
    15310,
    5,
  ],
  [
    security,
    "Quantos crimes contra o património foram registados em Lisboa em 2024?",
    19900,
    5,
  ],
  [
    security,
    "Qual foi a taxa de criminalidade no concelho de Lisboa em 2024?",
    46.7,
    5,
  ],
  [security, "Qual foi o concelho com mais crimes em 2024?", 30853, 5],
  [security, "Quantos crimes foram registados em Portugal em 2024?", 354878, 5],
  [security, "Quantos crimes houve no concelho de Águeda em 2024?", 1420, 5],
  [
    "atlas-dos-internamentos",
    "Quantos internamentos por enfarte agudo do miocárdio na ULS de Santa Maria em 2024?",
    460,
  ],
  ["atlas-dos-internamentos", "Quantos internamentos houve entre 2000 e 2024?"],
  [
    "memoria-economica-portugal",
    "Quanto foi o PIB a preços correntes em 2025?",
    308538.234,
    1,
  ],
  [
    "memoria-estatistica-portugal",
    'Qual foi o valor do INE 0006869 para "Portugal · Rede fixa" em 2025?',
    42.2,
    2,
  ],
  ["tribunal-de-contas", "Quantas fichas do Tribunal de Contas em 2025?", 139],
  [
    "atlas-da-mortalidade",
    "Em que dia de 2021 morreram mais pessoas em Portugal?",
    748,
  ],
  [
    "atlas-demografico",
    "Quantos nascimentos houve em Portugal em 2024?",
    84642,
    4,
  ],
  [
    "atlas-imigracao",
    "Quantos contribuintes estrangeiros havia no distrito de Lisboa em Setembro de 2026?",
    319714,
    2,
  ],
  [
    "beneficios-fiscais-portugal",
    "Quantos beneficiários de benefícios fiscais havia em 2025?",
    106613,
    3,
  ],
  [
    "atlas-dos-apoios-publicos",
    "Quantos apoios públicos houve em 2025?",
    213655,
    3,
  ],
  ["estado-em-contas", "Quantos registos orçamentais em 1995?", 497],
  ["pareceres-cada", "Quantos pareceres da CADA em 2025?", 505],
  ["deliberacoes-erc", "Quantas deliberações da ERC em 2025?", 455],
  [
    "patrimonio-publico-doado",
    "Quantas cedências de património público em 2025?",
    55,
  ],
  [
    "atlas-da-jurisprudencia",
    "Quantos acórdãos no Atlas da Jurisprudência em 2025?",
    17275,
  ],
  ["casos-de-politica", "Quantos casos de política?"],
  ["natal-em-contas", "Quantos contratos de Natal?"],
  ["caderno-parlamentar", "Quantas intervenções fez o deputado Paulo Muacho?"],
  ["sad-em-contas", "Quantas contas anuais das sociedades desportivas?", 326],
  [
    "atlas-do-futebol",
    "Quantas incidências na Liga dos Campeões em 2025?",
    4576,
  ],
  ["cinema-portugues-em-contas", "Quantos filmes portugueses?", 1058],
  ["portugal-mineiro", "Quantas concessões mineiras históricas?", 3645],
  [
    "mapa-das-emissoes-industriais",
    "Quantos registos de emissões industriais em 2024?",
    1072,
  ],
  [
    "atlas-associacoes-ambiente",
    "Qual foi o resultado líquido da ADPM em 2025?",
    -55112.38,
    3,
  ],
  [
    "transparencia-dos-media",
    "Quem é o proprietário da revista Nova Gente?",
    "Jacques da Conceição Rodrigues",
    1,
  ],
  ["escolas-em-contexto", "Quantas escolas do primeiro ciclo em 2024?", 904],
  [
    "atlas-dos-cursos-superiores",
    "Quantos registos de acesso ao ensino superior em 2025?",
    3396,
  ],
  [
    "observatorio-das-urgencias",
    "Quantos registos diários de urgências em Outubro de 2026?",
    2759,
  ],
];
test("every registered project has a reproducible question", () => {
  expect(new Set(cases.map(([slug]) => slug))).toEqual(
    new Set(PROJECTOS.map((p) => p.slug))
  );
});
real(
  "direct questions across the published catalogue produce reproducible evidence",
  async () => {
    const c = await getCatalogue();
    const slugSet = new Set(cases.map(([slug]) => slug));
    const outsideSchema = c.entries.filter(
      (e) =>
        !planSchema.safeParse({
          project: e.project,
          id: e.id,
          op: "listar",
          column: (e.columns?.length ?? 0) - 1,
          filters: [],
          other: "",
          otherProject: "",
          from: "",
          to: "",
        }).success
    );
    expect(outsideSchema.map((e) => e.project + "/" + e.id)).toEqual([]);
    const route = "https://paginaum.pt/datapolis/perguntas";
    const errors: string[] = [];
    console.info(
      "COVERAGE",
      c.entries.length,
      c.entries.filter((t) => t.live).length,
      PROJECTOS.map((p) => p.slug).filter((p) => !slugSet.has(p))
    );
    const count = c.entries.filter(
      (e) => e.project === security && e.id.startsWith("atlas-")
    ).length;
    console.info("SECURITY TABLES", count);
    for (const [slug, question, n, col] of cases) {
      try {
        const a = await (
          await POST(
            new Request(route, {
              method: "POST",
              body: JSON.stringify({ question }),
            })
          )
        ).json();
        if (!a.proof || a.via !== "directa") throw Error(a.text);
        const p = planSchema.parse(
          JSON.parse(
            Buffer.from(
              new URL(a.proof, route).searchParams.get("q")!,
              "base64url"
            ).toString()
          )
        );
        const r = await resolvePlan(p);
        console.info(
          "CHECK",
          slug,
          p.id,
          r.rows.length,
          r.sentence.slice(0, 170)
        );
        expect(p.project).toBe(slug);
        if (slug === "o-estado-compra") {
          const col = question.startsWith("Quantos") ? 1 : 2;
          expect(p).toMatchObject({
            id: "base-years",
            op: "somar",
            from: "2025",
            to: "2025",
            column: col,
          });
          expect(r.rows).toHaveLength(1);
          expect(r.rows[0][0]).toBe("2025");
          expect(Number(r.rows[0][col])).toBeGreaterThan(0);
        }
        if (question.startsWith("Confere o PIB")) {
          expect(p.otherProject).toBe("memoria-estatistica-portugal");
          expect(r.rows).toHaveLength(1);
          expect(r.rows[0][0]).toBe("2025");
          expect(r.rows[0][1]).toBe(r.rows[0][2]);
          expect(r.otherSource).toBeTruthy();
        }
        if (slug === "casos-de-politica" || slug === "natal-em-contas") {
          const political = slug === "casos-de-politica";
          const source = political
            ? await import("../../projecto/casos-de-politica/_lib/data")
            : await import("../../projectos/natal-em-contas/archive");
          const all = question.startsWith("Quantos registos");
          const secondary = question.startsWith("Quantas ");
          const primary =
            "cases" in source ? source.cases.length : source.indexed.length;
          expect(r.rows).toHaveLength(
            all
              ? source.records.length
              : secondary
                ? source.records.length - primary
                : primary
          );
          if (!all)
            expect(
              new Set(r.rows.map((row) => row[political ? 7 : 9]))
            ).toEqual(
              new Set([
                political
                  ? secondary
                    ? "Ficha documental"
                    : "Caso"
                  : secondary
                    ? "Pista em apuramento"
                    : "Contrato indexado",
              ])
            );
        }
        expect(r.sentence).toBe(a.text);
        expect(r.rows.length).toBeGreaterThan(0);
        if (n !== undefined) {
          if (p.op === "contar") expect(r.rows.length).toBe(n);
          else
            expect(
              r.rows.some((row) =>
                col === undefined ? row.includes(n) : row[col] === n
              )
            ).toBe(true);
        }
        if (question.startsWith("Compara"))
          expect(r.rows.map((row) => row[5]).sort()).toEqual([15310, 30853]);
        if (question.includes("entre 2000"))
          expect(a.text.replace(/\s/g, "")).toContain("26147500");
      } catch (e) {
        const msg =
          question + " " + String(e).replace(/\s+/g, " ").slice(0, 230);
        console.info("ERR", msg);
        errors.push(msg);
      }
    }
    expect(errors).toEqual([]);
    expect(count).toBeGreaterThanOrEqual(254);
    expect(
      c.projects.filter((p) => !slugSet.has(p.slug)).map((p) => p.slug)
    ).toEqual([]);
    const global = await (
      await GET(new Request(route + "?query=municipios-599-2024"))
    ).json();
    expect(global.entries[0]).toMatchObject({
      project: security,
      id: "municipios-599-2024",
    });
    const byId = await GET(
      new Request(route + "?project=" + security + "&query=municipios-599-2024")
    );
    expect((await byId.json()).entries[0].id).toBe("municipios-599-2024");
  },
  260000
);
real(
  "all municipal labels resolve to the right source and category",
  async () => {
    const c = await getCatalogue();
    const e = c.entries.find(
      (t) => t.project === security && t.id === "municipios-599-2024"
    )!;
    const d = await getDatum(e, {
      project: e.project,
      id: e.id,
      from: "2024",
      to: "2024",
      column: -1,
      filters: [],
      op: "listar",
      other: "",
      otherProject: "",
    });
    const rows = d.rows.filter(
      (r) => r[1] === "2024" && r[2] === "Total" && r[3] === "Município"
    );
    expect(new Set(rows.map((r) => r[0])).size).toBe(308);
    for (const r of rows) {
      const t = String(r[0]);
      const p = securityQuestion(
        "Quantos crimes foram registados no concelho de " + t + " em 2024?",
        year
      );
      expect(p?.id).toBe(e.id);
      expect(p?.filters.map((f) => f.value)).toEqual([
        fold(t),
        "Total",
        "Município",
      ]);
    }
  },
  40000
);
real(
  "all 39 files in a large INE indicator are available as one reproducible table",
  async () => {
    const p = {
      project: "memoria-estatistica-portugal",
      id: "stat-48-ine-0006239",
      op: "listar" as const,
      column: 2,
      from: "",
      to: "",
      other: "",
      otherProject: "",
      filters: [],
    };
    const t = await resolvePlan(p);
    console.info("Complete INE table", t.rows.length);
    expect(t.rows.length).toBe(64499);
    expect(t.href).toMatch(/prova=[0-9a-f]{64}$/);
  },
  90000
);
real(
  "municipal and national source books keep every available partition and distinguish an unpublished measure",
  async () => {
    const c = await getCatalogue();
    const entries = c.entries.filter(
      (e) => e.project === "atlas-imigracao" && e.id.startsWith("atlas-")
    );
    expect(entries.length).toBeGreaterThanOrEqual(160);
    let observations = 0;
    for (const entry of entries) {
      const d = await getDatum(entry, {
        project: entry.project,
        id: entry.id,
        op: "listar",
        column: -1,
        from: "",
        to: "",
        other: "",
        otherProject: "",
        filters: [],
      });
      expect(d.rows.length).toBeGreaterThan(0);
      observations += d.rows.length;
      expect(d.rows.every((r) => r.length === entry.columns?.length)).toBe(
        true
      );
    }
    console.info("Migration edition", entries.length, observations);
    expect(observations).toBeGreaterThanOrEqual(1107535);
    for (const project of [
      "atlas-associacoes-ambiente",
      "pareceres-cada",
      "deliberacoes-erc",
      "patrimonio-publico-doado",
    ]) {
      const tables = c.entries.filter(
        (e) =>
          e.project === project &&
          e.live === "federado" &&
          (project === "atlas-associacoes-ambiente" ||
            ["fichas-texto", "documentos-doacao"].includes(e.id))
      );
      expect(tables.length).toBeGreaterThan(0);
      for (const entry of tables) {
        const d = await getDatum(entry, {
          project,
          id: entry.id,
          op: "listar",
          column: -1,
          from: "",
          to: "",
          other: "",
          otherProject: "",
          filters: [],
        });
        console.info("Archive edition", project, entry.id, d.rows.length);
        expect(d.rows.length).toBeGreaterThan(0);
      }
    }
  },
  180000
);

real(
  "source counts, cohorts, triage and mortality geographies are independently visible",
  async () => {
    const c = await getCatalogue();
    const entries = c.entries.filter(
      (e) =>
        /^(infocursos$|dgeec-|sico-|sns-|dias-reportados$)/.test(e.id) &&
        [
          "atlas-da-mortalidade",
          "atlas-dos-cursos-superiores",
          "escolas-em-contexto",
          "observatorio-das-urgencias",
        ].includes(e.project) &&
        e.live === "federado"
    );
    expect(entries.length).toBeGreaterThanOrEqual(19);
    for (const entry of entries) {
      const period = entry.id === "dias-reportados" ? "2026-10" : "";
      const d = await getDatum(entry, {
        project: entry.project,
        id: entry.id,
        op: "listar",
        column: -1,
        from: period,
        to: period,
        other: "",
        otherProject: "",
        filters: [],
      });
      const counts = d.columns?.map((t, i) =>
        t[1] === "number"
          ? d.rows.filter((r) => typeof r[i] === "number").length
          : -1
      );
      console.info(
        "Education and health",
        entry.id,
        d.rows.length,
        JSON.stringify(counts)
      );
      expect(d.rows.length).toBeGreaterThan(0);
      expect(d.rows.every((r) => r.length === d.columns?.length)).toBe(true);
      if (entry.id.startsWith("sns-") || entry.id === "dias-reportados") {
        expect(counts?.every((n) => n !== 0)).toBe(true);
        console.info(
          "SNS DATES",
          entry.id,
          d.rows.map((r) => String(r[1])).sort()[0],
          d.rows
            .map((r) => String(r[1]))
            .sort()
            .at(-1)
        );
      }
      if (entry.id === "infocursos") {
        expect(d.rows).toHaveLength(38500);
        expect(counts?.[13]).toBe(31931);
      }
      if (entry.id === "dias-reportados") {
        expect(d.rows.some((r) => typeof r[17] === "number")).toBe(true);
        const column = d.columns!.length - 1;
        const plan = {
          project: entry.project,
          id: entry.id,
          op: "maximo" as const,
          column,
          from: period,
          to: period,
          filters: [],
          other: "",
          otherProject: "",
        };
        const r = await resolvePlan(plan);
        const maximum = Math.max(
          ...d.rows.map((row) =>
            typeof row[column] === "number" ? Number(row[column]) : -Infinity
          )
        );
        expect(r.rows.some((row) => row[column] === maximum)).toBe(true);
        expect(r.columns[column][0]).toBe("Abandonos · Sem triagem");
        await expect(
          resolvePlan({ ...plan, column: column + 1 })
        ).rejects.toThrow("A coluna pedida não existe");
      }
    }
  },
  150000
);
