import type dataset from "./data/series.json";

export type Annual = (typeof dataset.annual)[number];
export type Unit = (typeof dataset.units)[number];
export const chartPath = "/infografias/corpus-covid-hospitais";
export const articlePath =
  "/2026/06/14/covid-19-nos-hospitais-internamentos-e-obitos";
export const views = [
  {
    slug: "evolucao",
    title: "Cinco anos de internamentos com COVID-19",
    lead: "39 unidades locais de saúde do continente · 2020–2024",
  },
  {
    slug: "uls",
    title: "Quanto pesaram os internamentos prolongados em cada ULS?",
    lead: "COVID-19 como diagnóstico secundário e internamento de oito ou mais dias · Acumulado de 2020 a 2024",
  },
] as const;
export type View = (typeof views)[number];
export const number = (n: number) =>
  String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export const percent = (n: number) => n.toFixed(1).replace(".", ",") + "%";
export const ratio = (n: number, d: number) => (100 * n) / d;
export const groups = [
  {
    count: "primary",
    deaths: "primaryDeaths",
    label: "Diagnóstico principal",
    colour: "#215782",
  },
  {
    count: "long",
    deaths: "longDeaths",
    label: "Secundário · 8 ou mais dias",
    colour: "#b9531e",
  },
  {
    count: "other",
    deaths: "otherDeaths",
    label: "Secundário · menos de 8 dias",
    colour: "#75868f",
  },
] as const;
export const yearlyModes = {
  episodes: "Internamentos",
  share: "Percentagem dos internamentos",
  deaths: "Óbitos no hospital",
  fatality: "Letalidade hospitalar",
} as const;
export type YearMode = keyof typeof yearlyModes;
export const total = (row: Annual) => row.primary + row.long + row.other;
export const totalDeaths = (row: Annual) =>
  row.primaryDeaths + row.longDeaths + row.otherDeaths;
export const isPercent = (mode: YearMode) =>
  mode === "share" || mode === "fatality";
export function values(row: Annual, mode: YearMode) {
  return groups.map((g) => {
    if (mode === "share") return ratio(row[g.count], total(row));
    if (mode === "fatality") return ratio(row[g.deaths], row[g.count]);
    return row[mode === "deaths" ? g.deaths : g.count];
  });
}
export function annualTotal(row: Annual, mode: YearMode) {
  if (mode === "share") return 100;
  if (mode === "fatality") return ratio(totalDeaths(row), total(row));
  return mode === "deaths" ? totalDeaths(row) : total(row);
}
export const unitModes = {
  share: "Peso no total da ULS",
  long: "Internamentos prolongados",
  deaths: "Óbitos no grupo",
  fatality: "Letalidade no grupo",
} as const;
export type UnitMode = keyof typeof unitModes;
export function unitValue(u: Unit, mode: UnitMode) {
  if (mode === "share") return ratio(u.long, u.total);
  if (mode === "fatality") return ratio(u.deaths, u.long);
  return u[mode];
}
export const controlStyle =
  "mt-1 block max-w-full rounded border border-stone-400 bg-white px-2 py-1.5 text-sm font-normal text-stone-900";
