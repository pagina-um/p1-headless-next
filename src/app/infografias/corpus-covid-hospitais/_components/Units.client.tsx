"use client";
import { useState } from "react";
import {
  controlStyle,
  number,
  percent,
  ratio,
  unitModes,
  unitValue,
  type Unit,
  type UnitMode,
} from "../modelo";

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt")
    .trim();
export default function Units({ units }: { units: Unit[] }) {
  const [mode, setMode] = useState<UnitMode>("share"),
    [query, setQuery] = useState(""),
    [chosen, setChosen] = useState("ULS da Lezíria");
  const all = [...units].sort(
    (a, b) =>
      unitValue(b, mode) - unitValue(a, mode) ||
      a.name.localeCompare(b.name, "pt")
  );
  const rows = all.filter((u) => fold(u.name).includes(fold(query)));
  const current = rows.find((u) => u.name === chosen) ?? rows[0];
  const fmt = mode === "share" || mode === "fatality" ? percent : number;
  const max = all.length ? unitValue(all[0], mode) : 1;
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-3">
        <label className="min-w-0 text-sm font-semibold">
          Pesquisar ULS
          <input
            type="search"
            aria-label="Pesquisar ULS"
            className={controlStyle}
            value={query}
            placeholder="Nome da ULS"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="min-w-0 text-sm font-semibold">
          Ordenar por
          <select
            className={controlStyle}
            aria-label="Ordenar por"
            value={mode}
            onChange={(e) => setMode(e.target.value as UnitMode)}
          >
            {Object.entries(unitModes).map(([id, t]) => (
              <option key={id} value={id}>
                {t}
              </option>
            ))}
          </select>
        </label>
      </div>
      {current ? (
        <div
          aria-live="polite"
          role="status"
          className="mb-3 border-l-4 border-[#00786e] bg-stone-50 px-3 py-2"
        >
          <h4 className="m-0 font-serif text-xl font-bold">{current.name}</h4>
          <p className="mb-0 pt-1 text-sm leading-normal">
            Dos {number(current.total)} internamentos com COVID-19,{" "}
            {number(current.long)} tiveram a infecção como diagnóstico
            secundário e duraram pelo menos oito dias (
            {percent(ratio(current.long, current.total))}). Neste grupo
            registaram-se {number(current.deaths)} óbitos (
            {percent(ratio(current.deaths, current.long))}).
          </p>
        </div>
      ) : (
        <p role="status" className="py-2 text-sm">
          Nenhuma ULS corresponde a esta pesquisa.
        </p>
      )}
      {rows.length > 0 && (
        <div
          className="max-h-[32rem] overflow-y-auto rounded border border-stone-200 p-2"
          role="region"
          tabIndex={0}
          aria-label={unitModes[mode] + " por ULS"}
        >
          {rows.map((u) => (
            <button
              type="button"
              key={u.name}
              onClick={() => setChosen(u.name)}
              aria-pressed={u.name === current?.name}
              className="mb-1.5 grid w-full grid-cols-[minmax(0,1fr)_auto] items-end gap-x-2 rounded px-2 py-1 text-left text-sm hover:bg-stone-100 aria-pressed:bg-[#e6f4f2]"
            >
              <span className="font-medium">{u.name}</span>
              <strong className="tabular-nums">
                {fmt(unitValue(u, mode))}
              </strong>
              <span className="col-span-2 mt-1 h-1.5 w-full bg-stone-100">
                <span
                  className="block h-full bg-[#00786e]"
                  style={{ width: (100 * unitValue(u, mode)) / max + "%" }}
                />
              </span>
            </button>
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <details className="my-3 border-t border-stone-300 pt-2">
          <summary className="cursor-pointer text-sm font-semibold">
            Ver tabela por ULS ({rows.length})
          </summary>
          <div
            tabIndex={0}
            role="region"
            aria-label="Tabela por unidade local de saúde"
            className="mt-2 overflow-x-auto"
          >
            <table className="w-full border-collapse text-right text-xs sm:text-sm">
              <caption className="py-1 text-left">
                Totais acumulados de 2020 a 2024
              </caption>
              <thead>
                <tr>
                  {[
                    "Unidade local de saúde",
                    "Com COVID-19",
                    "Grupo ≥8 dias",
                    "Peso do grupo",
                    "Óbitos no grupo",
                    "Letalidade",
                  ].map((t) => (
                    <th
                      key={t}
                      scope="col"
                      className="border-b border-stone-400 p-1 first:text-left"
                    >
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.name} className="border-b border-stone-200">
                    <th scope="row" className="p-1 text-left">
                      {u.name}
                    </th>
                    {[
                      number(u.total),
                      number(u.long),
                      percent(ratio(u.long, u.total)),
                      number(u.deaths),
                      percent(ratio(u.deaths, u.long)),
                    ].map((s, i) => (
                      <td key={i} className="p-1">
                        {s}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  );
}
