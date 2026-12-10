import catalogue from "./data/catalogo.json";
import type annual from "./data/series.json";

export { catalogue };
export const articlePath = "/2026/09/12/ideacao-suicida-jovens-disparou";
export const chartsPath = "/infografias/corpus-ideacao-jovens";
export type View = (typeof catalogue)[number];
export type Year = (typeof annual)[number];
export type Group = {
  caption: string;
  year?: number;
  values: number[];
  info: string;
};
export type Panel = {
  heading: string;
  groups: Group[];
  series: { colour: string; name?: string }[];
  tick: number;
  goal: number;
  mode?: "group" | "stack";
  unit?: string;
  format?: (v: number) => string;
};
type Stat = [string, string, string];
type Comparison = { panels: Panel[]; stats: Stat[]; summary: string };

const ink = "#344b60",
  wine = "#872c40",
  rose = "#b34a60";
export const number = (v: number) =>
  String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const percent = (v: number) =>
  Number.isFinite(v) ? v.toFixed(1).replace(".", ",") + "%" : "—";
const sign = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "");
const signed = (v: number) => sign(v) + number(Math.abs(v));
const relative = (a: number, b: number) =>
  a ? sign(b - a) + percent((100 * Math.abs(b - a)) / a) : "—";
const ideation = (r: Year) => r.ideacaoF + r.ideacaoM;
const total = (r: Year) => r.menores + r.adultos;
const lethality = (r: Year) => (100 * r.obitosMenores) / r.menores;
const girlsShare = (r: Year) => percent((100 * r.ideacaoF) / ideation(r));
const deaths = (r: Year) =>
  r.obitosMenores +
  (r.obitosMenores === 1 ? " óbito" : " óbitos") +
  " em " +
  r.menores +
  " internamentos";
function byYear(
  annual: Year[],
  values: (r: Year) => number[],
  description: (r: Year) => string
): Group[] {
  return annual.map((r) => ({
    caption: String(r.ano),
    year: r.ano,
    values: values(r),
    info: r.ano + " · " + description(r),
  }));
}
function admissions(
  annual: Year[],
  getCount: (r: Year) => number,
  tick: number,
  goal: number
): Panel {
  return {
    heading: "Internamentos por ano",
    groups: byYear(
      annual,
      (r) => [getCount(r)],
      (r) => number(getCount(r)) + " internamentos"
    ),
    series: [{ colour: wine }],
    tick,
    goal,
  };
}
function variations(a: Year, b: Year, getCount: (r: Year) => number): Stat[] {
  const x = getCount(a),
    y = getCount(b);
  return [
    ["Variação relativa", relative(x, y), a.ano + " a " + b.ano],
    ["Diferença em episódios", signed(y - x), number(x) + " para " + number(y)],
  ];
}
export function comparison(
  annual: Year[],
  slug: string,
  a: Year,
  b: Year,
  share: boolean
): Comparison {
  if (slug === "ideacao") {
    const distribution: Panel = {
      heading: "Distribuição por sexo",
      mode: "stack",
      unit: share ? "Percentagem dos internamentos" : "Episódios",
      groups: byYear(
        annual,
        (r) =>
          share
            ? [
                (100 * r.ideacaoM) / ideation(r),
                (100 * r.ideacaoF) / ideation(r),
              ]
            : [r.ideacaoM, r.ideacaoF],
        (r) =>
          r.ideacaoF +
          " raparigas e " +
          r.ideacaoM +
          " rapazes · " +
          girlsShare(r) +
          " dos episódios no sexo feminino"
      ),
      series: [
        { name: "Rapazes", colour: ink },
        { name: "Raparigas", colour: rose },
      ],
      tick: share ? 25 : 30,
      goal: share ? 100 : 150,
      format: share ? (n) => number(n) + "%" : number,
    };
    return {
      panels: [admissions(annual, ideation, 30, 150), distribution],
      stats: [
        ...variations(a, b, ideation),
        [
          "Raparigas em " + b.ano,
          girlsShare(b),
          b.ideacaoF + " em " + ideation(b) + " internamentos",
        ],
      ],
      summary:
        "Em " +
        b.ano +
        ", os hospitais registaram " +
        ideation(b) +
        " internamentos de menores com ideação suicida como diagnóstico principal.",
    };
  }
  if (slug === "lesao") {
    const fatal: Panel = {
      heading: "Letalidade no internamento",
      groups: byYear(
        annual,
        (r) => [lethality(r)],
        (r) => deaths(r) + " (" + percent(lethality(r)) + ")"
      ),
      series: [{ colour: ink }],
      tick: 0.2,
      goal: 0.8,
      format: percent,
      unit: "Óbitos por 100 internamentos",
    };
    return {
      panels: [admissions(annual, (r) => r.menores, 100, 400), fatal],
      stats: [
        ...variations(a, b, (r) => r.menores),
        ["Letalidade em " + b.ano, percent(lethality(b)), deaths(b)],
      ],
      summary:
        "Em " +
        b.ano +
        ", foram registados " +
        b.menores +
        " internamentos de menores nesta categoria. A letalidade conta os óbitos ocorridos durante esses internamentos.",
    };
  }
  const group = (caption: string, x: number, y: number): Group => ({
    caption,
    values: [x, y],
    info:
      caption +
      " · " +
      a.ano +
      ": " +
      number(x) +
      " · " +
      b.ano +
      ": " +
      number(y) +
      " internamentos",
  });
  const comparison: Panel = {
    heading: "Comparação entre os dois anos",
    groups: [
      group("Menores", a.menores, b.menores),
      group("Adultos", a.adultos, b.adultos),
      group("Total", total(a), total(b)),
    ],
    series: [
      { name: "Ano de referência · " + a.ano, colour: ink },
      { name: "Ano em análise · " + b.ano, colour: wine },
    ],
    mode: "group",
    tick: 500,
    goal: 2500,
  };
  const yearly: Panel = {
    heading: "Menores e adultos por ano",
    groups: byYear(
      annual,
      (r) => [r.menores, r.adultos],
      (r) =>
        number(r.menores) +
        " menores e " +
        number(r.adultos) +
        " adultos · " +
        number(total(r)) +
        " internamentos"
    ),
    series: [
      { name: "Menores de 18 anos", colour: wine },
      { name: "18 ou mais anos", colour: ink },
    ],
    mode: "group",
    tick: 500,
    goal: 2000,
  };
  const difference = total(b) - total(a),
    minors = b.menores - a.menores;
  return {
    panels: [comparison, yearly],
    stats: [
      [
        "Variação no total",
        signed(difference),
        number(total(a)) + " para " + number(total(b)),
      ],
      [
        "Variação nos menores",
        signed(minors),
        a.menores + " para " + b.menores,
      ],
      [
        "Parcela da variação líquida",
        percent(difference ? (100 * minors) / difference : NaN),
        difference
          ? "Diferença nos menores / diferença no total"
          : "Sem variação no total",
      ],
    ],
    summary:
      "De " +
      a.ano +
      " para " +
      b.ano +
      ", a diferença foi de " +
      signed(minors) +
      " episódios nos menores e de " +
      signed(b.adultos - a.adultos) +
      " nos adultos.",
  };
}
export function annualTable(annual: Year[], slug: string) {
  if (slug === "ideacao")
    return {
      headers: ["Ano", "Total", "Raparigas", "Rapazes", "% de raparigas"],
      rows: annual.map((r) => [
        String(r.ano),
        number(ideation(r)),
        number(r.ideacaoF),
        number(r.ideacaoM),
        girlsShare(r),
      ]),
    };
  if (slug === "lesao")
    return {
      headers: ["Ano", "Internamentos", "Óbitos no hospital", "Letalidade"],
      rows: annual.map((r) => [
        String(r.ano),
        number(r.menores),
        number(r.obitosMenores),
        percent(lethality(r)),
      ]),
    };
  return {
    headers: ["Ano", "Menores de 18", "18 ou mais", "Total"],
    rows: annual.map((r) => [
      String(r.ano),
      number(r.menores),
      number(r.adultos),
      number(total(r)),
    ]),
  };
}
