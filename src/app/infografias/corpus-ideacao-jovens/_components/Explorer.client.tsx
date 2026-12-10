"use client";
import { useId, useState } from "react";
import { annualTable, comparison, type View, type Year } from "../modelo";
import { Plot } from "./Plot";

const field =
  "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5 font-normal text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2";
function YearSelect({
  label,
  row,
  annual,
  onChange,
}: {
  label: string;
  row: Year;
  annual: Year[];
  onChange: (r: Year) => void;
}) {
  return (
    <label className="min-w-[7rem] text-xs font-semibold">
      {label}
      <select
        aria-label={label}
        value={row.ano}
        onChange={(e) => onChange(annual[e.currentTarget.selectedIndex])}
        className={field}
      >
        {annual.map((r) => (
          <option key={r.ano} value={r.ano}>
            {r.ano}
          </option>
        ))}
      </select>
    </label>
  );
}
export default function Explorer({
  view,
  annual,
}: {
  view: View;
  annual: Year[];
}) {
  const id = useId();
  const [base, setBase] = useState(
    annual.find((r) => r.ano === view.years[0])!
  );
  const [end, setEnd] = useState(annual.find((r) => r.ano === view.years[1])!);
  const [share, setShare] = useState(false);
  const { panels, stats, summary } = comparison(
    annual,
    view.slug,
    base,
    end,
    share
  );
  const { headers, rows } = annualTable(annual, view.slug);
  function choose(year: number) {
    const row = annual.find((r) => r.ano === year);
    if (row) setEnd(row);
  }
  return (
    <section
      id={"grafico-" + view.slug}
      data-corpus-jovens={view.slug}
      aria-labelledby={id}
      className="not-prose scroll-mt-24 border-y-2 border-[#872c40] bg-[#faf8f7] px-4 py-5 font-body-sans text-slate-900 sm:rounded sm:border-x sm:border-x-stone-200 sm:px-6 sm:py-6"
    >
      <h3
        id={id}
        className="m-0 font-serif text-2xl font-bold leading-tight md:text-3xl"
      >
        {view.title}
      </h3>
      <p className="mb-4 pt-1 text-sm text-stone-600">{view.lead}</p>
      <div className="mb-4 flex flex-wrap items-end gap-x-3 gap-y-2">
        <YearSelect
          annual={annual}
          label="Ano de referência"
          row={base}
          onChange={setBase}
        />
        <YearSelect
          annual={annual}
          label="Ano em análise"
          row={end}
          onChange={setEnd}
        />
        {view.slug === "ideacao" && (
          <label className="text-xs font-semibold">
            Distribuição por sexo
            <select
              className={field}
              aria-label="Distribuição por sexo"
              value={share ? "share" : "numbers"}
              onChange={(e) => setShare(e.target.value === "share")}
            >
              <option value="numbers">Em número</option>
              <option value="share">Em percentagem</option>
            </select>
          </label>
        )}
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {panels.map((panel) => (
          <Plot
            key={panel.heading}
            panel={panel}
            year={end.ano}
            onYear={choose}
          />
        ))}
      </div>
      <dl
        aria-label="Resultados da comparação"
        className="my-4 grid gap-2 sm:grid-cols-3"
      >
        {stats.map(([label, value, note]) => (
          <div
            key={label}
            className="min-w-0 border-l-2 border-[#872c40] bg-white px-3 py-2"
          >
            <dt className="text-xs font-medium text-stone-700">{label}</dt>
            <dd className="m-0">
              <strong className="block font-serif text-2xl font-bold tabular-nums text-[#762338]">
                {value}
              </strong>
              <small className="block text-xs leading-snug text-stone-600">
                {note}
              </small>
            </dd>
          </div>
        ))}
      </dl>
      <p
        role="status"
        aria-live="polite"
        className="mb-3 text-sm leading-normal"
      >
        {summary}
      </p>
      <details className="border-t border-stone-300 py-2">
        <summary className="cursor-pointer text-sm font-bold text-slate-800">
          Ver tabela anual
        </summary>
        <div
          tabIndex={0}
          role="region"
          aria-label={"Tabela · " + view.title}
          className="mt-2 max-w-full overflow-x-auto"
        >
          <table className="w-full border-collapse text-right text-xs tabular-nums sm:text-sm">
            <caption className="pb-2 text-left text-xs text-stone-600">
              {view.title} · 2017–2024
            </caption>
            <thead>
              <tr>
                {headers.map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="border-b border-stone-400 px-1.5 py-1.5 first:text-left"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([year, ...values]) => (
                <tr
                  key={year}
                  className="border-b border-stone-200 odd:bg-white"
                >
                  <th scope="row" className="px-1.5 py-1 text-left">
                    {year}
                  </th>
                  {values.map((v, i) => (
                    <td key={i} className="px-1.5 py-1">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="mb-0 border-t border-stone-200 pt-2 text-xs text-stone-600">
        Fonte: Base de Dados de Morbilidade Hospitalar da ACSS. Cálculos do{" "}
        <a href="https://corpus.paginaum.pt/" className="underline">
          CORPUS do PÁGINA UM
        </a>
        .
      </p>
    </section>
  );
}
