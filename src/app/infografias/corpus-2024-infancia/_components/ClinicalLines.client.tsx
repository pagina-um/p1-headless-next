"use client";
import { useState } from "react";
import Plot, {
  type Series,
} from "../../corpus-2024-volume/_components/Plot.client";
import {
  Age,
  ageLabel,
  Choice,
  controlRow,
  DataTable,
  field,
  format,
  sequence,
  universes,
  type Count,
} from "../../corpus-2024-volume/_components/Controls";

interface ClinicalData {
  title: string;
  initial: number;
  start: number;
  series: Series[];
  intervals: number[][];
  values: Count[][][];
  optional?: number;
  totals?: number[][];
}
export default function ClinicalLines({ data }: { data: ClinicalData }) {
  const [age, setAge] = useState(data.initial),
    [window, setWindow] = useState(0),
    [mode, setMode] = useState(0),
    [extra, setExtra] = useState(false);
  const [lo, hi] = data.intervals[window],
    active = data.series
      .map((s, i) => ({ ...s, i }))
      .filter((s) => s.i !== data.optional || extra);
  const rows = sequence(lo, hi).map((a) => ({
    age: a,
    values: active.map((s) => data.values[a - data.start][mode][s.i]),
  }));
  const totals = data.totals,
    bars = totals
      ? sequence(lo, hi).map((a) => ({
          age: a,
          values: [totals[a - data.start][mode]],
        }))
      : null;
  function changeWindow(index: number) {
    const [l, h] = data.intervals[index];
    setAge(Math.max(l, Math.min(h, age)));
    setWindow(index);
  }
  return (
    <>
      <Choice items={universes} value={mode} change={setMode} />
      <div className={controlRow}>
        <label className="text-sm font-semibold">
          Intervalo
          <select aria-label="Intervalo"
            className={field}
            value={window}
            onChange={(e) => changeWindow(Number(e.target.value))}
          >
            {data.intervals.map(([l, h], i) => (
              <option key={i} value={i}>
                {l} a {h} anos
              </option>
            ))}
          </select>
        </label>
        <Age lo={lo} hi={hi} value={age} change={setAge} />
        {data.optional !== undefined && (
          <label className="my-2 text-sm">
            <input
              type="checkbox"
              checked={extra}
              onChange={(e) => setExtra(e.target.checked)}
            />{" "}
            Incluir {data.series[data.optional].label.toLowerCase()}
          </label>
        )}
      </div>
      <Plot
        title={data.title}
        rows={rows}
        series={active}
        age={age}
        select={setAge}
      />
      <h4 className="font-semibold">{ageLabel(age)}</h4>
      <ul className="my-3 grid gap-2 sm:grid-cols-2">
        {active.map((s) => (
          <li
            key={s.label}
            className="flex items-center justify-between gap-2 border-b border-gray-200 pb-1 text-sm"
          >
            <span>
              <span
                className="mr-2 inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: s.color }}
              />
              {s.label}
            </span>
            <b>{format(data.values[age - data.start][mode][s.i])}</b>
          </li>
        ))}
      </ul>
      {bars && totals && (
        <>
          <h4 className="mt-5 font-semibold">
            Total de internamentos por idade
          </h4>
          <Plot
            title="Total de episódios de internamento por idade"
            kind="bars"
            rows={bars}
            series={[{ label: "Total", color: "#71879d" }]}
            age={age}
            select={setAge}
          />
          <p className="text-sm">
            {ageLabel(age)} · {format(totals[age - data.start][mode])} episódios
            de todas as causas
          </p>
        </>
      )}
      <DataTable
        title="Consultar a tabela por idade e diagnóstico"
        headings={[
          "Idade",
          ...active.map((s) => s.label),
          ...(totals ? ["Total de episódios"] : []),
        ]}
        rows={rows.map((r) => [
          ageLabel(r.age),
          ...r.values.map(format),
          ...(totals ? [format(totals[r.age - data.start][mode])] : []),
        ])}
      />
    </>
  );
}
