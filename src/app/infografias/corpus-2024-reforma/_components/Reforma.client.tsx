"use client";
import { useState } from "react";
import Plot from "../../corpus-2024-volume/_components/Plot.client";
import {
  Age,
  Choice,
  controlRow,
  format,
  Metrics,
  percent,
  Ranked,
  tableStyle,
  universes,
} from "../../corpus-2024-volume/_components/Controls";

interface Row {
  total: number;
  ranking: number[][];
}
type Data = { keys: Record<string, string[]>; ages: Row[][] };
export default function Reforma({ data }: { data: Data }) {
  const [age, setAge] = useState(69),
    [mode, setMode] = useState(0);
  const rows = data.ages.map((m) => m[mode]),
    row = rows[age - 60];
  const places = row.ranking.map(([code, n], i) => ({
    rank: i + 1,
    count: n,
    label: data.keys[code][0],
  }));
  const totals = [rows[0].total, rows[9].total, rows[15].total];
  const increase = (a: number, b: number) =>
    "+" + format(b - a) + " (+" + percent(b - a, a) + ")";
  return (
    <>
      <Choice items={universes} value={mode} change={setMode} />
      <div className={controlRow}>
        <Age lo={60} hi={75} value={age} change={setAge} />
      </div>
      <Plot
        title="Episódios dos 60 aos 75 anos"
        kind="bars"
        rows={rows.map((entry, i) => ({ age: i + 60, values: [entry.total] }))}
        series={[{ label: "Episódios", color: "#7a92a8" }]}
        age={age}
        select={setAge}
      />
      <h4 className="font-semibold">
        {age} anos · {format(row.total)} episódios
      </h4>
      <Ranked entries={places} total={row.total} />
      <h4 className="mt-5 font-semibold">
        Os três diagnósticos mais frequentes em cada idade
      </h4>
      <div className="my-3 overflow-x-auto">
        <table className={tableStyle}>
          <caption className="sr-only">
            Diagnósticos por idade e ordem de frequência
          </caption>
          <thead>
            <tr>
              <th>Ordem</th>
              {rows.map((_, i) => (
                <th key={i} scope="col">
                  <button
                    type="button"
                    className="underline"
                    aria-pressed={i + 60 === age}
                    onClick={() => setAge(i + 60)}
                  >
                    {i + 60}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2].map((rank) => (
              <tr key={rank}>
                <th scope="row">{rank + 1}.º</th>
                {rows.map((r, i) => {
                  const [key, n] = r.ranking[rank],
                    label = data.keys[key];
                  return (
                    <td key={i} style={{ backgroundColor: label[2] }}>
                      <button
                        type="button"
                        title={label[0] + " · " + format(n) + " episódios"}
                        aria-label={
                          i +
                          60 +
                          " anos, " +
                          label[0] +
                          ", " +
                          format(n) +
                          " episódios"
                        }
                        onClick={() => setAge(i + 60)}
                      >
                        {label[1]}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h4 className="mt-5 font-semibold">Evolução do número de episódios</h4>
      <Metrics
        items={[
          ["60 anos", format(totals[0])],
          ["69 anos", format(totals[1])],
          ["75 anos", format(totals[2])],
        ]}
      />
      <p className="text-sm">
        Dos 60 aos 69 anos, {increase(totals[0], totals[1])}. Dos 69 aos 75,{" "}
        {increase(totals[1], totals[2])}. Entre os 60 e os 75,{" "}
        {increase(totals[0], totals[2])}.
      </p>
    </>
  );
}
