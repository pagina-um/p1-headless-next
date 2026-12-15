import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { getCatalogue, getDatum } from "./dados";
import { interpret } from "./interpretar";
import { resolvePlan, planSchema } from "./resolver";
import { normalizePeriod } from "./prioritarios";
import { statisticalEntries } from "./estatistica";
import { GET, POST } from "./route";
import { PROJECTOS } from "@/projectos/registry";
import type { Plan } from "./modelo";

jest.mock("ai", () => ({}));
test("the saved national episode series and the independent source totals reconcile", () => {
  const [book] = JSON.parse(
    gunzipSync(
      readFileSync("data/datapolis-perguntas/atlas-dos-internamentos.json.gz")
    ).toString()
  );
  expect(book.rows).toHaveLength(25);
  expect(
    book.rows.reduce((n: number, r: [string, number]) => n + r[1], 0)
  ).toBe(26147500);
  expect(book.rows.at(-1)).toEqual(["2024", 883479]);
});
test("census, multi-year and non-ISO INE periods retain their scope", () => {
  expect(normalizePeriod("Março de 2021")).toBe("2021-03");
  expect(normalizePeriod("4.º Trimestre de 2021")).toBe("2021-Q4");
  expect(normalizePeriod("2020 / 2021")).toBe("2020/2021");
  expect(normalizePeriod("2020 - 2022")).toBe("2020–2022");
  expect(
    statisticalEntries([
      { k: "S", id: "ine-123", b: "10", n: "Censos", q: "Decenal" },
    ])
  ).toHaveLength(1);
});
const enabled =
  process.env.DATAPOLIS_PUBLIC_SOURCE_SMOKE === "1" ||
  (process.env.VERCEL_ENV === "preview" &&
    [
      "fix/datapolis-consulta-universal",
      "fix/datapolis-perguntas-fontes",
      "fix/datapolis-imigracao-arquivos",
      "fix/datapolis-educacao-saude","fix/datapolis-urgencias-fontes","fix/datapolis-classes-arquivo",
    ].includes(process.env.VERCEL_GIT_COMMIT_REF ?? ""));
const real = enabled ? describe : describe.skip;
real("Public edition integration", () => {
  test("reconciles answers with the original published observations and opens their evidence", async () => {
    const cases: [string, number][] = [
      ["Quantos internamentos houve em 2024?", 883479],
      ["Quantas pessoas foram internadas em 2024?", 620095],
      ["Quantos internamentos por I21 na ULS de Santa Maria em 2024?", 460],
      [
        "Quantos doentes internados por I21 na ULS de Santa Maria em 2024?",
        456,
      ],
      ["Quantos internamentos por I21 em 2024?", 10496],
      ["Quanto foi o PIB a preços correntes em 2025?", 308538.234],
      [
        'Qual foi o valor do INE 0006869 para "Portugal · Rede fixa" em 2025?',
        42.2,
      ],
      ["Quantas fichas do Tribunal de Contas em 2025?", 139],
      ["Em que dia de 2021 morreram mais pessoas em Portugal?", 748],
    ];
    const c = await getCatalogue();
    expect(
      c.entries.filter((e) => e.id.startsWith("stat-")).length
    ).toBeGreaterThanOrEqual(12093);
    expect(c.entries.some((e) => e.id === "s-d05bd85432fe5b")).toBe(false);
    for (const [question, n] of cases) {
      const ans = await POST(
        new Request("https://paginaum.pt/datapolis/perguntas", {
          method: "POST",
          body: JSON.stringify({ question }),
        })
      );
      const data = await ans.json();
      console.info("DIRECT CHECK", question, data.text);
      expect(data.via).toBe("directa");
      const q = new URL(data.proof, "https://paginaum.pt").searchParams.get(
        "q"
      )!;
      const p = planSchema.parse(
        JSON.parse(Buffer.from(q, "base64url").toString())
      );
      const ev = await resolvePlan(p);
      expect(ev.sentence).toEqual(data.text);
      if (p.op === "contar") expect(ev.rows.length).toBe(n);
      else if (p.op === "maximo") {
        expect(ev.rows.length).toBe(365);
        expect(ev.highlight).toEqual(["2021-01-20"]);
        expect(ev.rows[19][1]).toBe(n);
      } else {
        expect(ev.rows).toHaveLength(1);
        expect(ev.rows[0][p.column === -1 ? 1 : p.column]).toBe(n);
      }
    }
    const { plan } = await interpret(
      c,
      "Quanto foi o PIB a preços correntes em 2025?"
    );
    const browse = await GET(
      new Request(
        "https://paginaum.pt/datapolis/perguntas?project=tribunal-de-contas"
      )
    );
    const index = await browse.json();
    expect(
      index.entries.some((e: { id: string }) => e.id === "publico-fichas")
    ).toBe(true);
    const exact = await POST(
      new Request("https://paginaum.pt/datapolis/perguntas", {
        method: "POST",
        body: JSON.stringify({
          plan: {
            ...plan,
            project: "tribunal-de-contas",
            id: "publico-fichas",
            op: "contar",
            from: "",
            to: "",
          },
        }),
      })
    );
    const exactAnswer = await exact.json();
    expect(exactAnswer.text.replace(/\s/g, "")).toContain("4609");
    expect(exactAnswer.proof).toMatch(/prova=[0-9a-f]{64}$/);
    const joined = await resolvePlan({
      ...plan,
      other: "stat-39-slep-12518356",
      otherProject: "memoria-estatistica-portugal",
      op: "comparar",
    });
    expect(joined.rows[0].slice(1)).toEqual([308538.234, 308538.234]);
  }, 220000);
  test("retains fiscal rounding, budget lines, film grants and missing values in the original editions", async () => {
    const plan: Plan = {
      project: "beneficios-fiscais-portugal",
      id: "beneficiarios",
      op: "somar",
      column: 3,
      from: "2010",
      to: "2010",
      filters: [],
      other: "",
      otherProject: "",
    };
    const at = await resolvePlan(plan);
    expect(at.rows).toHaveLength(10834);
    expect(at.sentence.replace(/\s/g, "")).toContain("1370396345,16");
    expect(at.sentence).toContain("+7,19");
    const ledger = await resolvePlan({
      ...plan,
      project: "estado-em-contas",
      id: "rubricas-orcamentais",
      op: "contar",
      column: -1,
      from: "1995",
      to: "1995",
    });
    expect(ledger.rows).toHaveLength(497);
    const cinema = await resolvePlan({
      ...plan,
      project: "cinema-portugues-em-contas",
      id: "apoios-filmes",
      op: "listar",
      column: -1,
      from: "",
      to: "",
    });
    expect(cinema.rows.length).toBeGreaterThanOrEqual(534);
  }, 140000);
  test("checks named source tables for property, access, crime, football events and mining", async () => {
    const c = await getCatalogue();
    const samples: [string, string, number][] = [
      ["atlas-dos-cursos-superiores", "acesso-fases", 3396],
      ["atlas-do-futebol", "incidencias", 4000],
      ["atlas-da-seguranca", "municipios-599-2024", 50000],
      ["transparencia-dos-media", "titulares", 1800],
      ["transparencia-dos-media", "contrapartes", 3000],
      ["portugal-mineiro", "publico-concessoes", 3645],
      ["portugal-mineiro", "publico-direitos", 137],
      ["portugal-mineiro", "publico-sobreposicoes", 491],
      ["portugal-mineiro", "publico-documentos", 444],
    ];
    for (const [project, id, count] of samples) {
      const e = c.entries.find((t) => t.project === project && t.id === id)!;
      const t = await getDatum(e, {
        project,
        id,
        op: "listar",
        column: -1,
        from: "2025",
        to: "2025",
        filters:
          id === "incidencias"
            ? [{ column: 2, value: "Liga dos Campeões da UEFA" }]
            : [],
        other: "",
        otherProject: "",
      });
      console.info("EXTRA TABLE", project, id, t.rows.length);
      expect(t.rows.length).toBeGreaterThanOrEqual(count);
      expect(t.rows.every((row) => row.length === t.columns?.length)).toBe(
        true
      );
    }
  }, 150000);
  test("reads at least one original table for every supervised project without assuming that this covers all fields", async () => {
    const c = await getCatalogue(),
      seen = new Set<string>(),
      errors: string[] = [];
    const selected: Record<string, string> = {
      "memoria-economica-portugal": "bp-12518303",
      "memoria-estatistica-portugal": "stat-09-ine-0006869",
      "atlas-imigracao": "contribuintes-directos",
      "atlas-da-mortalidade": "series-diarias",
      "atlas-demografico": "ine-pop",
      "atlas-dos-internamentos": "diagnosticos-unidades",
      "atlas-da-jurisprudencia": "acordaos",
    };
    const queue = PROJECTOS.filter((v) => v.slug !== "corpus").map(
      (v) => v.slug
    );
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (queue.length) {
          const slug = queue.shift()!;
          const e = c.entries.find(
            (t) =>
              t.project === slug &&
              (selected[slug] ? t.id === selected[slug] : t.live)
          );
          if (!e) {
            errors.push(slug + " missing reader");
            continue;
          }
          const year =
            slug === "observatorio-das-urgencias"
              ? "2026-10"
              : slug === "atlas-dos-cursos-superiores"
                ? "2026"
                : slug === "atlas-da-mortalidade"
                  ? "2021"
                  : [
                        "escolas-em-contexto",
                        "atlas-do-futebol",
                        "atlas-dos-internamentos",
                      ].includes(slug)
                    ? "2024"
                    : "2025";
          const p: Plan = {
            project: slug,
            id: e.id,
            op: "listar",
            column: -1,
            from: year,
            to: year,
            filters:
              slug === "atlas-do-futebol"
                ? [{ column: 2, value: "Liga dos Campeões da UEFA" }]
                : slug === "atlas-da-mortalidade"
                  ? [{ column: 0, value: "Portugal" }]
                  : [],
            other: "",
            otherProject: "",
          };
          try {
            const r = await getDatum(e, p);
            console.info("DATA SOURCE", slug, e.id, r.rows.length);
            if (
              !r.rows.length ||
              !r.rows.every((row) => row.length === (r.columns?.length ?? 2))
            )
              throw Error("Invalid rows");
            seen.add(slug);
          } catch (err) {
            errors.push(slug + " " + String(err).slice(0, 100));
          }
        }
      })
    );
    console.info("VERIFIED SOURCES", seen.size, errors);
    expect(errors).toEqual([]);
    expect(seen.size).toEqual(PROJECTOS.length - 1);
  }, 240000);
});
