import data from "../data/series.json";
import type { View } from "../modelo";
import Annual from "./Annual.client";
import Units from "./Units.client";

export default function Infografia({ view }: { view: View }) {
  return (
    <section
      id={"grafico-" + view.slug}
      data-corpus-covid={view.slug}
      aria-label={view.title}
      className="not-prose scroll-mt-24 border-y-2 border-[#00786e] bg-white px-4 py-5 font-body-sans text-stone-900 sm:rounded sm:border-x sm:border-x-stone-200 sm:px-6"
    >
      <h3 className="m-0 font-serif text-2xl font-bold leading-tight md:text-3xl">
        {view.title}
      </h3>
      <p className="mb-4 pt-1 text-sm text-stone-600">{view.lead}</p>
      {view.slug === "evolucao" ? (
        <Annual annual={data.annual} />
      ) : (
        <Units units={data.units} />
      )}
      <p className="mb-1 pt-1 text-xs leading-normal text-stone-700">
        A duração conta os dias entre a entrada e a alta. O ficheiro não indica
        o dia do diagnóstico nem o local onde o doente contraiu a infecção. Os
        óbitos ocorreram durante o internamento e incluem todas as causas.
      </p>
      <p className="mb-0 pt-1 text-xs text-stone-600">
        Fonte: ACSS, Base de Dados de Morbilidade Hospitalar. Cálculos do{" "}
        <a href={data.source.url} className="underline">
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
