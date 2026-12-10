"use client";
import { useState } from "react";
import {
  Age,
  Choice,
  controlRow,
  field,
  format,
  Metrics,
  Ranked,
  tableStyle,
  universes,
} from "../../corpus-2024-volume/_components/Controls";
type RecordAtAge = { e: number; s: number; dx: number[][]; p?: number };
type Data = {
  ages: Record<string, { all: RecordAtAge; valid: RecordAtAge }>;
  names: Record<string, string>;
};
function rank(row: RecordAtAge) {
  let place = 0;
  return row.dx.map(([code, count], i) => {
    if (!i || count !== row.dx[i - 1][1]) place = i + 1;
    return { rank: place, code, count };
  });
}
export default function Longevidade({ data }: { data: Data }) {
  const [age, setAge] = useState(90),
    [mode, setMode] = useState(0),
    [sort, setSort] = useState("age");
  const at = (a: number) => data.ages[a][mode ? "valid" : "all"];
  const score = (a: number) => {
    const r = at(a);
    return (
      (sort === "pneumonia" ? (r.dx.find(([k]) => k === 122)?.[1] ?? 0) : r.s) /
      r.e
    );
  };
  const ages = Object.keys(data.ages)
    .map(Number)
    .sort((a, b) => (sort === "age" ? a - b : score(b) - score(a) || a - b));
  const row = at(age),
    metrics: [string, string][] = [
      ["Episódios aos " + age + " anos", format(row.e)],
    ];
  if (row.p !== undefined)
    metrics.push(["Utentes identificados", format(row.p)]);
  metrics.push([
    "Episódios com sépsis como diagnóstico principal",
    format(row.s),
  ]);
  return (
    <>
      <Choice items={universes} value={mode} change={setMode} />
      <div className={controlRow}>
        <Age lo={85} hi={104} value={age} change={setAge} />
      </div>
      <Metrics items={metrics} />
      <Ranked
        entries={rank(row).map((r) => ({ ...r, label: data.names[r.code] }))}
        total={row.e}
      />
      <details className="mt-4 rounded border border-gray-200" open>
        <summary className="cursor-pointer p-3 text-sm font-semibold">
          Tabela dos 85 aos 104 anos
        </summary>
        <label className="m-2 block text-sm">
          Ordenação
          <select aria-label="Ordenação"
            className={field}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="age">Idade crescente</option>
            <option value="pneumonia">Maior percentagem de pneumonia</option>
            <option value="sepsis">Maior percentagem de sépsis</option>
          </select>
        </label>
        <div className="max-h-96 overflow-auto">
          <table className={tableStyle}>
            <caption className="sr-only">
              Internamentos dos 85 aos 104 anos · {universes[mode]}
            </caption>
            <thead>
              <tr>
                {[
                  "Idade",
                  "Episódios",
                  ...(mode ? [] : ["Utentes identificados"]),
                  "Primeiro diagnóstico",
                  "Segundo diagnóstico",
                  "Terceiro diagnóstico",
                  "Sépsis",
                ].map((s) => (
                  <th key={s} scope="col">
                    {s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ages.map((a) => {
                const r = at(a),
                  ranked = rank(r);
                return (
                  <tr key={a} className={a === age ? "bg-teal-50" : ""}>
                    <th scope="row">
                      <button
                        type="button"
                        className="underline"
                        onClick={() => setAge(a)}
                      >
                        {a}
                      </button>
                    </th>
                    <td>{format(r.e)}</td>
                    {r.p !== undefined && <td>{format(r.p)}</td>}
                    {[1, 2, 3].map((p) => (
                      <td key={p}>
                        {ranked
                          .filter((x) => x.rank === p)
                          .map(
                            (x) =>
                              data.names[x.code] + " (" + format(x.count) + ")"
                          )
                          .join(" / ") || "—"}
                      </td>
                    ))}
                    <td>{format(r.s)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
