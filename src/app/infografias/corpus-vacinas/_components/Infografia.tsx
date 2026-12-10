import Serie, { type ChartEntry } from "./Serie.client";
import data from "../data/internamentos.json";

const series: Record<string, number[][][]> = data.series;

/** Only the series used by this view are passed to the browser. */
export default function Infografia({ entry }: { entry: ChartEntry }) {
  const keys = new Set(entry.variants.flatMap((variant) => variant.series));
  const datasets = Object.fromEntries(
    Array.from(keys, (key) => [
      key,
      series[key].map((year) =>
        year.map(([admissions, deaths]): [number, number] => [
          admissions,
          deaths,
        ])
      ),
    ])
  );
  return (
    <Serie
      entry={entry}
      datasets={datasets}
      firstYear={data.firstYear}
      lastYear={data.lastYear}
      groups={data.groups}
      source={data.source}
    />
  );
}

export function forDisease(entry: ChartEntry) {
  return function DiseaseFigure() {
    return <Infografia entry={entry} />;
  };
}
