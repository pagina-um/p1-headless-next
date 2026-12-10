import data from "../data/series.json";
import type { Panel, View } from "../modelo";
import Explorer from "./Explorer.client";

type CountsRow = { label: string; counts: number[] };
function panel(
  label: string,
  rows: CountsRow[],
  total: number[],
  note: string
): Panel {
  return {
    label,
    data: rows.map((r) => ({ label: r.label, values: [r.counts] })),
    columns: ["Episódios"],
    total,
    note,
  };
}
function panelsFor(view: View): Panel[] {
  const period = [175, 164];
  switch (view.slug) {
    case "distribuicao":
      return [
        panel(
          "Grupo etário",
          data.ages,
          period,
          "Idade à entrada. Abrange os quatro anos de 2021 a 2024."
        ),
        panel(
          "Ano de alta",
          data.years,
          [200, 188],
          "Em 2016, a ACSS começou a usar a ICD-10-CM a 1 de Outubro. A contagem desse ano cobre apenas parte do ano com esta classificação."
        ),
      ];
    case "idade-e-sexo":
      return [
        {
          label: "Ambos os sexos",
          data: data.ages.map((r) => ({
            label: r.label,
            values: [r.female, r.male],
          })),
          columns: ["Feminino", "Masculino"],
          total: period,
          note: "Cada par de barras corresponde a um grupo etário.",
        },
        ...(["female", "male"] as const).map((key, i) =>
          panel(
            i === 0 ? "Feminino" : "Masculino",
            data.ages.map((r) => ({ label: r.label, counts: r[key] })),
            [0, 1].map((j) => data.ages.reduce((s, r) => s + r[key][j], 0)),
            "Contagem dos episódios no sexo seleccionado."
          )
        ),
      ];
    case "setembro":
      return [
        panel(
          "Mês de entrada",
          data.months.entry,
          [17, 15],
          "Um episódio iniciado em Setembro terminou em Outubro. A admissão e a alta contam o mesmo internamento uma única vez."
        ),
        panel(
          "Mês de alta",
          data.months.discharge,
          [17, 15],
          "O mês corresponde à saída do hospital e pode diferir do mês em que o adolescente foi admitido."
        ),
      ];
    case "diagnosticos":
      return [
        panel(
          "Diagnósticos",
          data.diagnoses,
          period,
          "Incluem-se os diagnósticos com duas ou mais ocorrências no conjunto dos 175 episódios, e a miocardite viral mencionada na reportagem. O código entre parênteses é o do diagnóstico principal."
        ),
      ];
    case "hospitais":
      return [
        panel(
          "Instituições",
          data.hospitals,
          period,
          "A designação da instituição é a usada na extracção da ACSS. A contagem depende da dimensão e da população servida por cada hospital."
        ),
      ];
  }
}
export default function Infografia({ view }: { view: View }) {
  return (
    <section
      id={"grafico-" + view.slug}
      aria-label={view.title}
      data-corpus-adolescentes={view.slug}
      className="not-prose my-8 scroll-mt-24 rounded border border-gray-200 border-t-4 border-t-[#00786e] bg-white px-4 py-5 font-body-sans text-stone-900 sm:px-6"
    >
      <h3 className="m-0 font-serif text-2xl font-bold leading-tight md:text-3xl">
        {view.title}
      </h3>
      <p className="mb-4 mt-2 text-sm text-stone-700">{view.lead}</p>
      <Explorer panels={panelsFor(view)} kind={view.slug} />
      <p className="mb-0 mt-4 border-t border-gray-200 pt-2 text-xs leading-normal text-stone-600">
        Fonte: Base de Dados de Morbilidade Hospitalar da ACSS, código T50.B95A
        em qualquer dos dez diagnósticos. Cálculos do{" "}
        <a className="underline" href={data.source}>
          CORPUS do PÁGINA UM
        </a>
        .
      </p>
    </section>
  );
}
export function forView(view: View) {
  return function Figure() {
    return <Infografia view={view} />;
  };
}
