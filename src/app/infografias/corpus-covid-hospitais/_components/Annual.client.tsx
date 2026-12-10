"use client";
import { useState } from "react";
import {
  annualTotal,
  controlStyle,
  groups,
  isPercent,
  number,
  percent,
  total,
  values,
  yearlyModes,
  type Annual,
  type YearMode,
} from "../modelo";

export default function National({ annual }: { annual: Annual[] }) {
  const [mode, setMode] = useState<YearMode>("episodes");
  const [year, setYear] = useState(2022);
  const current = annual.find((r) => r.year === year)!;
  const fmt = isPercent(mode) ? percent : number;
  const max = { episodes: 50000, share: 100, deaths: 10000, fatality: 30 }[
    mode
  ];
  const ticks =
    mode === "fatality"
      ? [0, 10, 20, 30]
      : mode === "share"
        ? [0, 25, 50, 75, 100]
        : Array.from({ length: 6 }, (_, i) => (i * max) / 5);
  const y = (v: number) => 190 - (v / max) * 162;
  const selectYear = (n: number) => setYear(n);
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-3">
        <label className="text-sm font-semibold">
          Indicador
          <select
            className={controlStyle}
            aria-label="Indicador"
            value={mode}
            onChange={(e) => setMode(e.target.value as YearMode)}
          >
            {Object.entries(yearlyModes).map(([m, t]) => (
              <option key={m} value={m}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Ano em análise
          <select
            className={controlStyle}
            aria-label="Ano em análise"
            value={year}
            onChange={(e) => selectYear(Number(e.target.value))}
          >
            {annual.map((r) => (
              <option key={r.year} value={r.year}>
                {r.year}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="text-xs font-medium text-stone-600">
        {yearlyModes[mode]}
        {mode === "fatality" ? " · óbitos por 100 internamentos do grupo" : ""}
      </div>
      <svg
        viewBox="0 0 530 228"
        className="mx-auto block h-auto w-full max-w-[740px]"
        role="group"
        aria-label={yearlyModes[mode] + " por ano"}
      >
        {ticks.map((t) => (
          <g key={t} aria-hidden="true">
            <path d={`M54,${y(t)}H520`} stroke="#d7dddf" />
            <text
              x="48"
              y={y(t) + 4}
              textAnchor="end"
              fontSize="12"
              fill="#43505c"
            >
              {isPercent(mode) ? t + "%" : number(t)}
            </text>
          </g>
        ))}
        {annual.map((r, i) => {
          const x = 65 + i * 92,
            valuesForYear = values(r, mode),
            active = year === r.year;
          const info =
            r.year +
            " · " +
            groups
              .map((g, j) => g.label + " " + fmt(valuesForYear[j]))
              .join(" · ");
          return (
            <g
              key={r.year}
              tabIndex={0}
              role="button"
              aria-label={info}
              aria-pressed={active}
              className="cursor-pointer"
              onClick={() => selectYear(r.year)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  selectYear(r.year);
                }
              }}
            >
              <title>{info}</title>
              <rect
                x={x - 5}
                y="14"
                width="82"
                height="205"
                rx="4"
                fill={active ? "#e6f4f2" : "transparent"}
              />
              {valuesForYear.map((v, j) => {
                const grouped = mode === "fatality";
                const baseline = grouped
                  ? 0
                  : valuesForYear.slice(0, j).reduce((a, b) => a + b, 0);
                return (
                  <rect
                    key={groups[j].count}
                    x={grouped ? x + 5 + j * 21 : x + 9}
                    width={grouped ? 18 : 54}
                    y={y(baseline + v)}
                    height={Math.max(0, y(baseline) - y(baseline + v))}
                    fill={groups[j].colour}
                  />
                );
              })}
              <text
                x={x + 36}
                y="209"
                fontSize="14"
                fontWeight={active ? "bold" : "normal"}
                textAnchor="middle"
                fill="#263741"
              >
                {r.year}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {groups.map((g) => (
          <span key={g.count} className="flex items-center gap-1">
            <i
              className="inline-block h-2.5 w-2.5"
              style={{ background: g.colour }}
            />
            {g.label}
          </span>
        ))}
      </div>
      <div className="bg-stone-50 p-3" role="status" aria-live="polite">
        <h4 className="m-0 font-serif text-lg font-bold">
          {year} · {yearlyModes[mode]}
        </h4>
        <dl className="mt-2 grid gap-2 sm:grid-cols-3">
          {groups.map((g, i) => (
            <div
              key={g.count}
              className="border-l-2 pl-2"
              style={{ borderColor: g.colour }}
            >
              <dt className="text-xs">{g.label}</dt>
              <dd className="m-0 font-serif text-xl font-bold tabular-nums">
                {fmt(values(current, mode)[i])}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mb-0 pt-2 text-sm">
          Neste ano, {number(current.longDeaths)} dos {number(current.long)}{" "}
          internamentos prolongados com COVID-19 como diagnóstico secundário
          terminaram por óbito. No conjunto dos três grupos houve{" "}
          {number(total(current))} internamentos.
        </p>
      </div>
      <details className="my-3 border-t border-stone-300 pt-2">
        <summary className="cursor-pointer text-sm font-semibold">
          Ver tabela anual
        </summary>
        <div
          className="mt-2 overflow-x-auto"
          role="region"
          aria-label="Tabela anual"
          tabIndex={0}
        >
          <table className="w-full border-collapse text-right text-xs sm:text-sm">
            <caption className="pb-1 text-left">
              {yearlyModes[mode]} · 2020–2024
            </caption>
            <thead>
              <tr>
                {["Ano", ...groups.map((g) => g.label), "Total"].map((t) => (
                  <th
                    className="border-b border-stone-400 p-1 first:text-left"
                    key={t}
                    scope="col"
                  >
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {annual.map((r) => (
                <tr key={r.year} className="border-b border-stone-200">
                  <th className="p-1 text-left" scope="row">
                    {r.year}
                  </th>
                  {[...values(r, mode), annualTotal(r, mode)].map((v, i) => (
                    <td key={i} className="p-1">
                      {fmt(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
