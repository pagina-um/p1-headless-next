"use client";
import { useState } from "react";
import Plot from "../../corpus-2024-volume/_components/Plot.client";
import {
  Age,
  Choice,
  controlRow,
  DataTable,
  format,
  Metrics,
  percent,
} from "../../corpus-2024-volume/_components/Controls";

const series = [
  { label: "Causas obstétricas", color: "#224f95" },
  { label: "Outras causas em mulheres", color: "#c96e44" },
  { label: "Homens", color: "#afbccc" },
];
export default function Maternidade({ data }: { data: { rows: number[][] } }) {
  const [age, setAge] = useState(30),
    [women, setWomen] = useState(0);
  const active = women ? series.slice(0, 2) : series;
  const counts = data.rows.map(([total, f, ob]) =>
    women ? [ob, f - ob] : [ob, f - ob, total - f]
  );
  const rows = counts.map((values, i) => ({
    age: i + 18,
    values: values.map((n) => (100 * n) / data.rows[i][women]),
  }));
  const denominator = data.rows[age - 18][women],
    selected = counts[age - 18];
  return (
    <>
      <Choice
        label="Denominador"
        items={["Ambos os sexos", "Apenas mulheres"]}
        value={women}
        change={setWomen}
      />
      <div className={controlRow}>
        <Age lo={18} hi={45} value={age} change={setAge} />
      </div>
      <Plot
        title="Proporção de episódios com causa obstétrica"
        kind="stack"
        rows={rows}
        series={active}
        age={age}
        select={setAge}
      />
      <p className="font-semibold">
        Aos {age} anos, {format(selected[0])} de {format(denominator)} episódios
        têm causa obstétrica ({percent(selected[0], denominator)}).
      </p>
      <Metrics
        items={active.map((s, i) => [
          s.label,
          format(selected[i]) + " · " + percent(selected[i], denominator),
        ])}
      />
      <DataTable
        title="Consultar os episódios por idade"
        headings={["Idade", ...active.map((s) => s.label)]}
        rows={counts.map((r, i) => [String(i + 18), ...r.map(format)])}
      />
      <p className="text-sm text-stone-700">
        Aos 30 anos, a obstetrícia corresponde a 4.596 dos 7.417 episódios, ou
        62,0% do total e 77,3% dos internamentos de mulheres.
      </p>
    </>
  );
}
