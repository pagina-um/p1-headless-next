"use client";
import { useState } from "react";
import {
  Age,
  ageLabel,
  Choice,
  controlRow,
  format,
  Ranked,
  universes,
  type Count,
} from "../../corpus-2024-volume/_components/Controls";

interface Row {
  e: Count;
  v: Count;
  all: Count[][];
  valid: Count[][];
}
export default function Diagnosticos({
  data,
}: {
  data: { rows: Row[]; names: Record<string, string> };
}) {
  const [age, setAge] = useState(39),
    [mode, setMode] = useState(0);
  const row = data.rows[age],
    total = mode ? row.v : row.e;
  const entries = (mode ? row.valid : row.all).map(([code, n], i) => ({
    rank: i + 1,
    count: n,
    label:
      code !== null && n !== null
        ? data.names[code]
        : "Categoria com contagem reservada",
  }));
  return (
    <>
      <Choice items={universes} value={mode} change={setMode} />
      <div className={controlRow}>
        <Age lo={0} hi={109} value={age} change={setAge} slider />
      </div>
      <h4 className="font-semibold">
        {ageLabel(age)} ·{" "}
        {age >= 105
          ? "Ordenação reservada para estas idades"
          : format(total) +
            (mode
              ? " episódios que cumprem o critério estatístico"
              : " episódios na linha de internamento")}
      </h4>
      {age >= 105 ? (
        <p className="my-4">
          O número de casos é demasiado pequeno para apresentar uma hierarquia
          informativa.
        </p>
      ) : (
        <>
          <Ranked entries={entries} total={total} />
          <p className="text-sm text-stone-600">
            A barra representa a percentagem de todos os episódios da idade e do
            universo seleccionados.
          </p>
        </>
      )}
      <p className="mt-3 text-sm text-stone-700">
        Aos 39 anos, a doença renal crónica lidera com 405 registos. Quando se
        aplica o critério estatístico, lidera o grupo das alterações da cavidade
        amniótica, com 322 episódios.
      </p>
    </>
  );
}
