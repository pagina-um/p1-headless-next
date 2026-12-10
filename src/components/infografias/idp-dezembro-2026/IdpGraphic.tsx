import { DeputyTable } from "./DeputyTable";
import { Method } from "./Method";
import { PartyComparison } from "./PartyComparison";
import { caderno, edition, number, type Party, type Ranking } from "./edition";

export type Graphic = Ranking | "bureau" | "method" | "parties";

const captions: Record<Graphic, { title: string; note?: string }> = {
  method: { title: "Como se calcula o IDP" },
  parties: {
    title: "As três maiores bancadas",
    note: "A média da bancada é a média simples dos IDP individuais.",
  },
  "national-top": {
    title: "Os dez primeiros do IDP",
    note: "Apenas duas décimas separam os três primeiros classificados.",
  },
  "national-bottom": {
    title: "Os dez últimos do IDP",
    note: "Quatro deputados partilham o 223.º lugar, com 31,3 pontos.",
  },
  "PSD-top": {
    title: "As notas mais altas do PSD",
    note: "A nota de corte de 51,4 pontos é partilhada por dois deputados.",
  },
  "PSD-bottom": {
    title: "As notas mais baixas do PSD",
    note: "A nota de corte de 31,3 pontos é partilhada por quatro deputados.",
  },
  "CH-top": {
    title: "As notas mais altas do Chega",
    note: "O primeiro classificado da bancada tem 23,7 pontos de vantagem sobre o segundo.",
  },
  "CH-bottom": {
    title: "As notas mais baixas do Chega",
    note: "A nota de corte de 49,7 pontos é partilhada por dois deputados.",
  },
  "PS-top": {
    title: "As notas mais altas do PS",
    note: "O primeiro classificado da bancada tem 3,2 pontos de vantagem sobre o segundo.",
  },
  "PS-bottom": {
    title: "As notas mais baixas do PS",
    note: "A nota de corte de 37,9 pontos é partilhada por dois deputados.",
  },
  bureau: {
    title: "O IDP dos membros da Mesa",
    note: "As notas incluem a correcção pelo serviço na Mesa. Deputados com a mesma pontuação à décima partilham o lugar.",
  },
};

function description(graphic: Graphic) {
  if (graphic === "method")
    return "Seis rubricas perfazem 100 pontos. A posição nacional usa a soma arredondada à décima.";
  if (graphic === "parties")
    return "PSD, Chega e PS ocupam 207 dos 230 lugares da Assembleia da República.";
  if (graphic === "bureau")
    return "Pontuação final e lugar entre os 230 deputados em funções.";
  if (graphic.startsWith("national-"))
    return "Pontuação final dos deputados em funções, numa escala de 0 a 100.";
  const [party, end] = graphic.split("-");
  const { seats, mean } = edition.parties[party as Party];
  const cut = end === "top" ? "Cinco primeiros" : "Cinco últimos";
  return `${cut} da bancada, incluindo os empates. Lugar entre os ${edition.classified} deputados. A bancada ocupa ${seats} lugares e tem um IDP médio de ${number.format(mean)} pontos.`;
}

export function IdpGraphic({ graphic }: { graphic: Graphic }) {
  const { title, note } = captions[graphic];
  const ranking = graphic !== "parties" && graphic !== "method";
  return (
    <section
      aria-label={title}
      data-idp-graphic={graphic}
      className="not-prose my-8 w-full min-w-0 border-y border-stone-300 bg-white p-4 text-left font-sans text-stone-900 sm:px-6 sm:py-5"
    >
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[11px] uppercase tracking-wider text-stone-600">
        <span className="font-semibold">Caderno Parlamentar</span>
        <time dateTime={edition.cutoff}>3 de Dezembro de 2026</time>
      </div>
      <h3 className="font-serif text-2xl font-bold leading-tight sm:text-3xl">
        {title}
      </h3>
      <p className="pb-4 pt-1.5 text-sm leading-snug text-stone-600">
        {description(graphic)}
      </p>
      {graphic === "method" ? (
        <Method />
      ) : graphic === "parties" ? (
        <PartyComparison />
      ) : (
        <DeputyTable
          title={title}
          groups={
            graphic === "bureau"
              ? edition.bureau
              : [{ ids: edition.rankings[graphic] }]
          }
        />
      )}
      {note && <p className="pt-3 text-sm leading-snug">{note}</p>}
      <footer className="pt-4 text-xs leading-relaxed text-stone-600">
        {ranking
          ? "Dados e retratos da Assembleia da República."
          : "Dados da Assembleia da República."}{" "}
        Cálculo do PÁGINA UM. Apuramento provisório.{" "}
        <a href={caderno}>Caderno Parlamentar</a>
      </footer>
    </section>
  );
}
