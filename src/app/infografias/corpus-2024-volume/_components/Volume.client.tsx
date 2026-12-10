"use client";
import { useState } from "react";
import Plot from "./Plot.client";
import {
  Age,
  ageLabel,
  controlRow,
  DataTable,
  field,
  format,
  Metrics,
  sequence,
  type Count,
} from "./Controls";

const intervals = [
  [0, 109],
  [1, 19],
  [20, 49],
  [50, 89],
  [90, 109],
];
const series = [
  { label: "Episódios", color: "#1748a6" },
  { label: "Utentes identificados", color: "#b25731", dash: "5 4" },
];
export default function Volume({ data }: { data: { rows: Count[][] } }) {
  const [age, setAge] = useState(78),
    [window, setWindow] = useState(0);
  const [lo, hi] = intervals[window];
  const rows = sequence(lo, hi).map((a) => ({ age: a, values: data.rows[a] }));
  function changeWindow(index: number) {
    const [l, h] = intervals[index];
    setAge(Math.max(l, Math.min(h, age)));
    setWindow(index);
  }
  return (
    <>
      <div className={controlRow}>
        <label className="text-sm font-semibold">
          Intervalo
          <select aria-label="Intervalo"
            className={field}
            value={window}
            onChange={(e) => changeWindow(Number(e.target.value))}
          >
            {intervals.map(([l, h], i) => (
              <option key={i} value={i}>
                {i === 0 ? "Todas as idades" : l + " a " + h + " anos"}
              </option>
            ))}
          </select>
        </label>
        <Age lo={lo} hi={hi} value={age} change={setAge} slider />
      </div>
      <Plot
        title="Internamentos e utentes identificados por idade"
        rows={rows}
        series={series}
        age={age}
        select={setAge}
      />
      <h4 className="font-semibold">{ageLabel(age)}</h4>
      <Metrics
        items={series.map((s, i) => [s.label, format(data.rows[age][i])])}
      />
      <DataTable
        title="Consultar os valores por idade"
        headings={["Idade", ...series.map((s) => s.label)]}
        rows={rows.map((r) => [ageLabel(r.age), ...r.values.map(format)])}
      />
      <p className="text-sm text-stone-700">
        Aos 78 anos, o SNS registou 17.045 episódios em 11.310 utentes
        identificados.
      </p>
    </>
  );
}
