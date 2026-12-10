import type { ReactNode } from "react";

type Edition = { title: string; lead: string; source: string; anchor: string };
export function Figure({
  edition,
  children,
}: {
  edition: Edition;
  children: ReactNode;
}) {
  return (
    <section
      id={edition.anchor}
      aria-label={edition.title}
      className="not-prose mx-auto my-6 w-full min-w-0 max-w-4xl scroll-mt-24 rounded-md border border-gray-200 border-t-4 border-t-[#00786e] bg-white p-4 text-base text-stone-900 sm:p-6"
    >
      <h3 className="font-serif text-2xl font-bold leading-tight md:text-3xl">
        {edition.title}
      </h3>
      <p className="my-3 leading-relaxed text-stone-700">{edition.lead}</p>
      {children}
      <p className="mt-5 border-t border-gray-200 pt-2 text-right text-xs leading-relaxed text-stone-600">
        {edition.source}
      </p>
    </section>
  );
}

export type Count = number | null;
const number = new Intl.NumberFormat("de-DE");
const decimal = new Intl.NumberFormat("pt-PT", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
export const format = (v: Count) =>
  v == null ? "Menos de 5" : number.format(v);
export const percent = (n: number, d: number) =>
  decimal.format((100 * n) / d) + "%";
export const ageLabel = (a: number) =>
  a === 0 ? "Menos de 1 ano" : a === 1 ? "1 ano" : a + " anos";
export const sequence = (lo: number, hi: number) =>
  Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
export const field =
  "block max-w-full rounded border border-gray-300 bg-white px-2 py-2 text-sm text-stone-900";
export const controlRow = "my-4 flex flex-wrap items-end gap-x-4 gap-y-3";
export const tableStyle =
  "w-full border-collapse text-left text-sm [&_td]:border-b [&_td]:border-gray-200 [&_td]:p-2 [&_th]:border-b [&_th]:border-gray-300 [&_th]:p-2 [&_th]:font-semibold";

export function Age({
  lo,
  hi,
  value,
  change,
  slider = false,
}: {
  lo: number;
  hi: number;
  value: number;
  change: (age: number) => void;
  slider?: boolean;
}) {
  return (
    <>
      <label className="text-sm font-semibold">
        Idade
        <select aria-label="Idade"
          className={field}
          value={value}
          onChange={(e) => change(Number(e.target.value))}
        >
          {sequence(lo, hi).map((a) => (
            <option value={a} key={a}>
              {ageLabel(a)}
            </option>
          ))}
        </select>
      </label>
      {slider && (
        <input
          className="mb-3 w-full min-w-24 max-w-52 accent-[#00786e]"
          aria-label="Percorrer as idades"
          aria-valuetext={ageLabel(value)}
          type="range"
          min={lo}
          max={hi}
          value={value}
          onChange={(e) => change(Number(e.target.value))}
        />
      )}
    </>
  );
}

export function Choice({
  items,
  value,
  change,
  label = "Universo de contagem",
}: {
  items: string[];
  value: number;
  change: (value: number) => void;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="my-3 flex flex-wrap gap-2">
      {items.map((item, index) => (
        <button
          key={item}
          type="button"
          className={
            "rounded border px-3 py-2 text-left text-sm font-semibold " +
            (index === value
              ? "border-[#00786e] bg-[#00786e] text-white"
              : "border-gray-300 bg-white text-stone-700 hover:bg-gray-100")
          }
          aria-pressed={index === value}
          onClick={() => change(index)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}
export const universes = ["Todos os registos", "Critério estatístico da ACSS"];

export function Metrics({ items }: { items: [string, string][] }) {
  return (
    <dl className="my-3 grid grid-cols-2 gap-3 md:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label} className="border-l-2 border-[#00786e] pl-3">
          <dt className="text-sm text-stone-600">{label}</dt>
          <dd className="font-serif text-xl font-bold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function DataTable({
  title,
  headings,
  rows,
}: {
  title: string;
  headings: string[];
  rows: ReactNode[][];
}) {
  return (
    <details className="my-4 rounded border border-gray-200">
      <summary className="cursor-pointer p-3 text-sm font-semibold">
        {title}
      </summary>
      <div className="overflow-x-auto">
        <table className={tableStyle}>
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              {headings.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={j}>{cell}</td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
export function Ranked({
  entries,
  total,
}: {
  entries: { rank: number; label: string; count: Count }[];
  total: Count;
}) {
  return (
    <ol className="my-3 space-y-3">
      {entries.map(({ rank, label, count }, index) => (
        <li
          key={index}
          className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-2 gap-y-1"
        >
          <strong>{rank}.º</strong>
          <span>{label}</span>
          <b className="text-right text-sm tabular-nums">
            {format(count)}
            {count !== null && total ? " · " + percent(count, total) : ""}
          </b>
          {count !== null && total ? (
            <div
              aria-hidden="true"
              className="col-start-2 col-end-4 h-2 rounded-sm bg-gray-100"
            >
              <div
                className="h-full rounded-sm bg-[#00786e]"
                style={{ width: (100 * count) / total + "%" }}
              />
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
