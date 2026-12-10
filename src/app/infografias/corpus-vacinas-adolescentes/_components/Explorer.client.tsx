"use client";
import { useState } from "react";
import type { Panel, View } from "../modelo";
const field =
  "rounded border border-gray-300 bg-white px-2 py-1.5 text-sm text-stone-900";
const button =
  "rounded border border-gray-300 px-3 py-1.5 text-sm font-medium aria-pressed:border-[#00786e] aria-pressed:bg-[#e2f2ef] aria-pressed:text-[#00574e]";
const accent = ["#00786e", "#345c89"];
const normalise = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const value = (n: number, total: number, percentage: boolean) =>
  percentage
    ? (total ? (100 * n) / total : 0).toLocaleString("pt-PT", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }) + "%"
    : String(n);
export default function Explorer({
  panels,
  kind,
}: {
  panels: Panel[];
  kind: View["slug"];
}) {
  const [index, setIndex] = useState(0),
    [valid, setValid] = useState(false),
    [share, setShare] = useState(false),
    [search, setSearch] = useState(""),
    [order, setOrder] = useState("count"),
    [limit, setLimit] = useState("top");
  const panel = panels[index];
  const f = valid ? 1 : 0;
  const ranked = kind === "diagnosticos" || kind === "hospitais";
  let rows = panel.data.filter(
    (r) => kind !== "hospitais" || r.values[0][f] >= 5
  );
  if (ranked) {
    rows = rows.filter((r) => normalise(r.label).includes(normalise(search)));
    rows.sort(
      (a, b) =>
        (order === "count" ? b.values[0][f] - a.values[0][f] : 0) ||
        a.label.localeCompare(b.label, "pt")
    );
    if (
      kind === "diagnosticos" &&
      limit === "top" &&
      !search &&
      rows.length > 10
    ) {
      const threshold = rows
        .map((r) => r.values[0][f])
        .sort((a, b) => b - a)[9];
      rows = rows.filter((r) => r.values[0][f] >= threshold);
    }
  }
  const total = panel.total[f],
    max = Math.max(1, ...rows.flatMap((r) => r.values.map((v) => v[f])));
  return (
    <div>
      {panels.length > 1 && (
        <div
          className="mb-3 flex flex-wrap gap-2"
          role="group"
          aria-label="Perspectiva do gráfico"
        >
          {panels.map((p, i) => (
            <button
              type="button"
              className={button}
              key={p.label}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              {p.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
        <label className="flex max-w-full flex-col gap-1 text-xs font-medium">
          Critério da ACSS
          <select
            className={field}
            value={valid ? "valid" : "all"}
            onChange={(e) => setValid(e.target.value === "valid")}
          >
            <option value="all">
              Todos os classificados como internamento
            </option>
            <option value="valid">
              Válidos para a estatística de internamento
            </option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          Mostrar
          <select
            className={field}
            value={share ? "share" : "count"}
            onChange={(e) => setShare(e.target.value === "share")}
          >
            <option value="count">Número de episódios</option>
            <option value="share">Percentagem do total</option>
          </select>
        </label>
        {ranked && (
          <label className="flex flex-col gap-1 text-xs font-medium">
            Ordenar por
            <select
              className={field}
              value={order}
              onChange={(e) => setOrder(e.target.value)}
            >
              <option value="count">Número de episódios</option>
              <option value="az">Ordem alfabética</option>
            </select>
          </label>
        )}
        {kind === "diagnosticos" && (
          <label className="flex flex-col gap-1 text-xs font-medium">
            Lista
            <select
              className={field}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            >
              <option value="top">Dez primeiros, incluindo empates</option>
              <option value="all">Todos os diagnósticos da selecção</option>
            </select>
          </label>
        )}
        {ranked && (
          <label className="flex max-w-full flex-col gap-1 text-xs font-medium">
            {kind === "hospitais"
              ? "Pesquisar instituição"
              : "Pesquisar nome ou código"}
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={field}
            />
          </label>
        )}
      </div>
      <p role="status" className="mb-3 mt-4 text-sm text-stone-700">
        <b>{total} episódios</b> no universo seleccionado.
        {ranked &&
          ` ${rows.length} ${kind === "hospitais" ? "instituições" : "diagnósticos"} na lista.`}
      </p>
      {panel.columns.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-4 text-xs">
          {panel.columns.map((c, i) => (
            <span key={c} className="flex items-center gap-1">
              <i
                aria-hidden
                className="inline-block h-2.5 w-3"
                style={{ backgroundColor: accent[i] }}
              />
              {c}
            </span>
          ))}
        </div>
      )}
      <div className="space-y-2" aria-hidden="true">
        {rows.map((r) => (
          <div
            key={r.label}
            className="grid items-center gap-x-3 sm:grid-cols-[minmax(8rem,38%)_1fr]"
          >
            <span className="text-sm leading-tight">{r.label}</span>
            <div className="space-y-0.5">
              {r.values.map((v, i) => (
                <div
                  key={i}
                  className="grid grid-cols-[1fr_3.5rem] items-center gap-2"
                >
                  <div className="relative h-2.5 rounded-sm bg-stone-100">
                    <div
                      className="h-full rounded-sm transition-[width] motion-reduce:transition-none"
                      style={{
                        width: `${(v[f] / max) * 100}%`,
                        backgroundColor: accent[i],
                      }}
                    />
                  </div>
                  <span className="text-right text-xs font-semibold tabular-nums">
                    {value(v[f], total, share)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {rows.length === 0 && (
        <p className="text-sm">Nenhum resultado para esta pesquisa.</p>
      )}
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer font-semibold text-[#00574e]">
          Consultar a tabela
        </summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full border-collapse text-sm">
            <caption className="sr-only">
              {panel.label} · {total} episódios
            </caption>
            <thead>
              <tr>
                <th scope="col" className="p-1 text-left">
                  {panel.label}
                </th>
                {panel.columns.map((c) => (
                  <th key={c} scope="col" className="p-1 text-right">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-t border-gray-200">
                  <th scope="row" className="p-1 text-left font-normal">
                    {r.label}
                  </th>
                  {r.values.map((v, i) => (
                    <td key={i} className="p-1 text-right tabular-nums">
                      {value(v[f], total, share)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="mb-0 mt-3 text-xs leading-normal text-stone-600">
        {panel.note}{" "}
        {share &&
          "As percentagens usam o total indicado, incluindo os episódios fora da lista visível."}
      </p>
    </div>
  );
}
