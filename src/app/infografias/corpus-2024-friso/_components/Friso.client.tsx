"use client";
import { useState } from "react";
import {
  Age,
  ageLabel,
  Choice,
  controlRow,
  format,
  Metrics,
  percent,
  type Count,
} from "../../corpus-2024-volume/_components/Controls";
interface Data {
  ages: { e: Count; p: Count; top: number[] | null }[];
  periods: {
    lo: number;
    hi: number;
    example: number;
    label: string;
    heading: string;
    story: string;
  }[];
  names: Record<string, string>;
}
export default function Friso({ data }: { data: Data }) {
  const [age, setAge] = useState(0),
    group = data.periods.findIndex((s) => age >= s.lo && age <= s.hi),
    stage = data.periods[group],
    row = data.ages[age];
  return (
    <>
      <Metrics
        items={[
          ["Episódios de internamento", "883.479"],
          ["Utentes identificados no ano", "620.093"],
        ]}
      />
      <Choice
        label="Etapas da vida"
        items={data.periods.map((p) => p.label)}
        value={group}
        change={(n) => setAge(data.periods[n].example)}
      />
      <div className={controlRow}>
        <Age lo={0} hi={109} value={age} change={setAge} slider />
      </div>
      <h4 className="font-serif text-xl font-bold">{stage.heading}</h4>
      <p className="my-2">{stage.story}</p>
      <Metrics
        items={[
          [ageLabel(age) + " · episódios", format(row.e)],
          ["Utentes identificados", format(row.p)],
        ]}
      />
      <p className="text-sm">
        {row.top && row.e
          ? data.names[row.top[0]] +
            " ocupa o primeiro lugar, com " +
            format(row.top[1]) +
            " episódios (" +
            percent(row.top[1], row.e) +
            ")."
          : "Ordenação dos diagnósticos reservada a partir dos 105 anos."}
      </p>
    </>
  );
}
