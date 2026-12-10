"use client";

import {
  useId,
  useMemo,
  useRef,
  useState,
  useEffect,
  type PointerEvent,
} from "react";

type Metric = "n" | "d" | "p";
type Pair = [number, number];
type Series = Pair[][];
export type ChartVariant = { key: string; label: string; series: string[] };
export type ChartEntry = {
  slug: string;
  key: string;
  title: string;
  lead: string;
  compare: boolean;
  variants: ChartVariant[];
};
type Props = {
  entry: ChartEntry;
  datasets: Record<string, Series>;
  firstYear: number;
  lastYear: number;
  groups: string[];
  source: { name: string; url: string };
};

const metrics: Record<Metric, string> = {
  n: "Internamentos",
  d: "Óbitos no internamento",
  p: "Letalidade hospitalar",
};
const colours = ["#1555a0", "#b4481d", "#23755d", "#762965"];
const dashes = [undefined, "7 3", "2 3", "9 3 2 3"];
const integer = new Intl.NumberFormat("pt-PT", {
  useGrouping: true,
  maximumFractionDigits: 2,
});
const decimal = new Intl.NumberFormat("pt-PT", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const selectClass =
  "block max-w-full rounded border border-gray-400 bg-white px-2 py-1.5 text-sm font-normal text-stone-900 dark:border-gray-600 dark:bg-stone-900 dark:text-stone-100";

function sum(pairs: Pair[]): Pair {
  return pairs.reduce<Pair>(
    (total, pair) => [total[0] + pair[0], total[1] + pair[1]],
    [0, 0]
  );
}
function fromGroup(row: Pair[], group: number): Pair {
  return group < 0 ? sum(row) : row[group];
}
function value(pair: Pair, metric: Metric): number | null {
  if (metric === "p") return pair[0] ? (100 * pair[1]) / pair[0] : null;
  return pair[metric === "n" ? 0 : 1];
}
function format(n: number | null, metric: Metric): string {
  if (n === null) return "—";
  return metric === "p" ? decimal.format(n) + "%" : integer.format(n);
}
function tickSpacing(maximum: number, metric: Metric) {
  if (!maximum) return metric === "p" ? 5 : 1;
  const target = maximum / 4;
  const order = 10 ** Math.floor(Math.log10(target));
  const scale =
    [1, 2, 2.5, 5, 10].find((candidate) => candidate >= target / order) ?? 10;
  return metric === "p" ? order * scale : Math.max(1, Math.ceil(order * scale));
}

export default function Serie({
  entry,
  datasets,
  firstYear,
  lastYear,
  groups,
  source,
}: Props) {
  const [metric, setMetric] = useState<Metric>("n");
  const [ages, setAges] = useState(entry.compare ? "compare" : "total");
  const [variantKey, setVariantKey] = useState(entry.variants[0].key);
  const [index, setIndex] = useState(lastYear - firstYear);
  const [hovering, setHovering] = useState(false);
  const [width, setWidth] = useState(700);
  const host = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const update = () =>
      setWidth(Math.max(220, Math.round(element.clientWidth)));
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const variant =
    entry.variants.find((candidate) => candidate.key === variantKey) ??
    entry.variants[0];
  const rows = useMemo(
    () =>
      datasets[variant.series[0]].map((row, year) =>
        row.map((_, group) =>
          sum(variant.series.map((key) => datasets[key][year][group]))
        )
      ),
    [datasets, variant]
  );
  const comparison = ages === "compare";
  const singleGroup = ages === "total" || comparison ? -1 : Number(ages);
  const series = comparison
    ? groups.map((name, group) => ({ name, group, colour: colours[group] }))
    : [
        {
          name: singleGroup < 0 ? "Todas as idades" : groups[singleGroup],
          group: singleGroup,
          colour: "#174d8a",
        },
      ];
  const period = sum(rows.map((row) => fromGroup(row, singleGroup)));
  const points = series.map(({ group }) =>
    rows.map((row) => value(fromGroup(row, group), metric))
  );
  const maximum = Math.max(0, ...points.flat().map((n) => n ?? 0));
  const step = tickSpacing(maximum, metric);
  const ceiling =
    maximum === 0
      ? step
      : Math.min(
          metric === "p" ? 100 : Infinity,
          Math.ceil(maximum / step) * step
        );
  const ticks = Array.from(
    { length: Math.floor(ceiling / step) + 1 },
    (_, i) => i * step
  );
  if (Math.abs(ticks[ticks.length - 1] - ceiling) > 0.0001) ticks.push(ceiling);
  const compact = width < 450;
  const height = compact ? 202 : 240;
  const left = compact ? 47 : 54,
    right = width - 14,
    top = 31,
    bottom = height - 27;
  const last = rows.length - 1;
  const dx = (right - left) / last;
  const x = (n: number) => left + n * dx;
  const y = (n: number) => bottom - (n * (bottom - top)) / ceiling;
  const xTicks = compact ? [0, 6, 12, 18, last] : [0, 4, 8, 12, 16, 20, last];
  const bars = !comparison && metric !== "p" && maximum < 35;
  function selectPoint(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const coordinate = ((event.clientX - rect.left) / rect.width) * width;
    setIndex(Math.max(0, Math.min(last, Math.round((coordinate - left) / dx))));
    setHovering(true);
  }
  function linePath(values: (number | null)[]) {
    let connected = false;
    return values
      .map((n, i) => {
        if (n === null) {
          connected = false;
          return "";
        }
        const command = connected ? "L" : "M";
        connected = true;
        return command + x(i).toFixed(2) + " " + y(n).toFixed(2);
      })
      .join(" ");
  }

  return (
    <section
      id={"grafico-" + entry.key}
      data-corpus-vacinas={entry.slug}
      aria-labelledby={id + "-title"}
      className="not-prose mx-3 min-w-0 rounded-sm border border-slate-300 border-t-4 border-t-[var(--color-primary)] bg-white p-3 font-body-sans text-stone-900 sm:mx-0 sm:p-6 dark:border-slate-600 dark:border-t-sky-400 dark:bg-stone-900 dark:text-stone-100"
    >
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-bold uppercase tracking-widest text-[var(--color-primary)] dark:text-sky-300">
          CORPUS · Internamentos
        </span>
        <span className="shrink-0 tabular-nums">
          {firstYear} – {lastYear}
        </span>
      </div>
      <h3
        id={id + "-title"}
        className="mt-1 font-serif text-2xl font-bold leading-tight md:text-3xl"
      >
        {entry.title}
      </h3>
      <p className="mb-4 mt-2 text-base leading-snug">{entry.lead}</p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-slate-300 py-3 dark:border-slate-600">
        <div className="text-sm font-semibold">
          {firstYear}–{lastYear}
          <span className="block text-xs font-normal">
            {singleGroup < 0 ? "Todas as idades" : groups[singleGroup]}
          </span>
        </div>
        <dl
          className="flex flex-wrap gap-x-5 gap-y-2 md:gap-x-8"
          aria-label="Totais do período"
        >
          {(["n", "d", "p"] as Metric[]).map((m, i) => (
            <div key={m} className="flex flex-col-reverse">
              <dt className="text-xs">
                {["Internamentos", "Óbitos", "Letalidade"][i]}
              </dt>
              <dd
                className="font-serif text-xl font-bold tabular-nums"
                data-total={m}
              >
                {format(value(period, m), m)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="my-3 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
        <label>
          Indicador
          <select
            aria-label="Indicador"
            className={selectClass}
            value={metric}
            onChange={(e) => {
              setMetric(e.target.value as Metric);
              setHovering(false);
            }}
          >
            {(Object.keys(metrics) as Metric[]).map((m) => (
              <option key={m} value={m}>
                {metrics[m]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Idades
          <select
            aria-label="Idades"
            className={selectClass}
            value={ages}
            onChange={(e) => {
              setAges(e.target.value);
              setHovering(false);
            }}
          >
            <option value="total">Todas as idades</option>
            <option value="compare">Comparar os quatro grupos</option>
            {groups.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {entry.variants.length > 1 && (
          <label className="min-w-0 max-w-full">
            Diagnósticos
            <select
              aria-label="Diagnósticos"
              className={selectClass}
              value={variantKey}
              onChange={(e) => {
                setVariantKey(e.target.value);
                setHovering(false);
              }}
            >
              {entry.variants.map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div ref={host} className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={
            entry.title +
            " · " +
            metrics[metric] +
            " de " +
            firstYear +
            " a " +
            lastYear
          }
          className="block h-auto w-full touch-pan-y overflow-visible text-slate-600 dark:text-slate-300"
          onPointerMove={(e) => {
            if (e.pointerType !== "touch") selectPoint(e);
          }}
          onPointerDown={selectPoint}
          onPointerLeave={() => setHovering(false)}
        >
          <text x="0" y="13" fill="currentColor" fontSize="13" fontWeight="600">
            {metric === "p" ? "% dos internamentos" : metrics[metric]}
          </text>
          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={left}
                x2={right}
                y1={y(v)}
                y2={y(v)}
                stroke="currentColor"
                opacity={v === 0 ? 0.55 : 0.22}
              />
              <text
                x={left - 7}
                y={y(v) + 4}
                textAnchor="end"
                fill="currentColor"
                fontSize="13"
              >
                {integer.format(v)}
              </text>
            </g>
          ))}
          {xTicks.map((i) => (
            <text
              key={i}
              x={x(i)}
              y={height - 6}
              textAnchor={i === last ? "end" : "middle"}
              fill="currentColor"
              fontSize="13"
            >
              {firstYear + i}
            </text>
          ))}
          {series.map((s, j) => (
            <g key={s.name} fill={s.colour}>
              {!bars && (
                <path
                  d={linePath(points[j])}
                  fill="none"
                  stroke={s.colour}
                  strokeWidth={comparison ? 2.1 : 2.6}
                  strokeDasharray={comparison ? dashes[j] : undefined}
                  strokeLinejoin="round"
                />
              )}
              {points[j].map((v, i) =>
                v === null ? null : bars ? (
                  <rect
                    key={i}
                    x={x(i) - Math.min(14, dx * 0.67) / 2}
                    y={y(v)}
                    width={Math.min(14, dx * 0.67)}
                    height={bottom - y(v)}
                    rx="1"
                  />
                ) : (
                  <circle
                    key={i}
                    cx={x(i)}
                    cy={y(v)}
                    r={comparison ? 1.9 : 2.2}
                  />
                )
              )}
            </g>
          ))}
          <line
            x1={x(index)}
            x2={x(index)}
            y1={top}
            y2={bottom}
            stroke="currentColor"
            strokeDasharray="3 4"
          />
          {points.map((values, j) => {
            const v = values[index];
            return v === null ? null : (
              <circle
                key={j}
                cx={x(index)}
                cy={y(v)}
                r="4.3"
                fill={series[j].colour}
                stroke="white"
                strokeWidth="1.5"
              />
            );
          })}
        </svg>
        {hovering && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-6 z-10 rounded bg-slate-900 px-3 py-2 text-xs leading-normal text-white shadow"
            style={{ left: Math.max(0, Math.min(x(index) + 7, width - 165)) }}
          >
            <b>{firstYear + index}</b>
            {series.map((s, j) => (
              <div key={s.name}>
                {s.name} · {format(points[j][index], metric)}
              </div>
            ))}
          </div>
        )}
      </div>
      <div
        className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs"
        aria-hidden="true"
      >
        {series.map((s, j) => (
          <span key={s.name} className="inline-flex items-center gap-1">
            <svg width="20" height="6">
              <line
                x1="0"
                x2="20"
                y1="3"
                y2="3"
                stroke={s.colour}
                strokeWidth="3"
                strokeDasharray={comparison ? dashes[j] : undefined}
              />
            </svg>
            {s.name}
          </span>
        ))}
      </div>
      <div className="rounded bg-slate-100 px-3 py-2.5 dark:bg-slate-800">
        <div className="flex items-center gap-3">
          <label htmlFor={id + "-year"} className="shrink-0 text-sm">
            Ano <strong className="tabular-nums">{firstYear + index}</strong>
          </label>
          <input
            id={id + "-year"}
            type="range"
            min={firstYear}
            max={lastYear}
            value={firstYear + index}
            step="1"
            aria-label={"Consultar ano — " + entry.title}
            className="w-full accent-[var(--color-primary)]"
            onChange={(e) => {
              setIndex(Number(e.target.value) - firstYear);
              setHovering(false);
            }}
          />
        </div>
        <div
          aria-live="polite"
          aria-atomic="true"
          data-ano={firstYear + index}
          className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm"
        >
          {series.map((s, j) => {
            const pair = fromGroup(rows[index], s.group);
            return (
              <span key={s.name}>
                {s.name}{" "}
                <strong className="tabular-nums">
                  {format(points[j][index], metric)}
                </strong>
                {metric === "p" && (
                  <small>
                    {" "}
                    {pair[0]
                      ? integer.format(pair[1]) +
                        " / " +
                        integer.format(pair[0])
                      : "Sem internamentos"}
                  </small>
                )}
              </span>
            );
          })}
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-[var(--color-primary)] dark:text-sky-300">
          Ver tabela anual
        </summary>
        <div
          className="mt-2 max-h-96 overflow-auto"
          tabIndex={0}
          role="region"
          aria-label={"Tabela anual de " + entry.title}
        >
          <table className="w-full border-collapse text-right text-xs tabular-nums md:text-sm">
            <caption className="pb-2 text-left font-semibold">
              {entry.variants.length > 1 ? variant.label : entry.title} ·{" "}
              {comparison
                ? metrics[metric] + " por grupo etário"
                : series[0].name + " · Internamentos, óbitos e letalidade"}
            </caption>
            <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800">
              <tr>
                <th scope="col" className="p-1.5 text-left">
                  Ano
                </th>
                {(comparison
                  ? groups
                  : ["Internamentos", "Óbitos", "Letalidade"]
                ).map((label) => (
                  <th key={label} scope="col" className="p-1.5">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr
                  key={i}
                  className="border-b border-slate-200 even:bg-slate-50 dark:border-slate-700 dark:even:bg-slate-800"
                >
                  <th scope="row" className="p-1.5 text-left">
                    {firstYear + i}
                  </th>
                  {(comparison
                    ? points.map((v) => format(v[i], metric))
                    : (["n", "d", "p"] as Metric[]).map((m) =>
                        format(value(fromGroup(row, singleGroup), m), m)
                      )
                  ).map((v, j) => (
                    <td key={j} className="p-1.5">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <p className="mt-3 border-t border-slate-300 pt-2 text-right text-xs text-stone-600 dark:text-stone-300">
        Fonte: ACSS, Base de Dados de Morbilidade Hospitalar ·{" "}
        <a className="underline" href={source.url}>
          CORPUS / PÁGINA UM
        </a>
        .
      </p>
    </section>
  );
}
