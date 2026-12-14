import { gzipSync, gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { PROJECTOS, projectoHref } from "@/projectos/registry";
import { day, type State } from "../estado";
import { fresh } from "./motor";
import type { Radar, Story } from "./modelo";
import type { Feed, Point } from "./fontes";

const hash = (v: unknown) =>
  createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 20);
const format = (v: number) =>
  v.toLocaleString("pt-PT", { maximumFractionDigits: 4 });
function edition(state: State) {
  const current = state.history.find(
    (x) =>
      x.proof &&
      x.proof === state.check?.hash &&
      ["published", "unchanged"].includes(x.outcome)
  );
  if (!current?.digest || state.check?.error) return;
  const i = state.history.findIndex(
    (x) => x.digest === current.digest && x.outcome === "published"
  );
  if (i < 0) return;
  const prior = state.history
    .slice(i + 1)
    .find(
      (x) =>
        x.digest && ["published", "unchanged", "restored"].includes(x.outcome)
    );
  if (
    !prior ||
    prior.digest === current.digest ||
    !Number.isFinite(Date.parse(state.history[i].at))
  )
    return;
  return day(state.history[i].at);
}
export function analyse(
  r: Radar,
  slug: string,
  feed: Feed,
  state: State,
  days: 7 | 14,
  clock: Date
) {
  const project = PROJECTOS.find((x) => x.slug === slug)!;
  const link = new URL(projectoHref(project), "https://paginaum.pt").href;
  const today = day(clock.toISOString());
  const previous = r.snapshots?.[slug];
  type Snapshot = Record<string, Point[]>;
  const values: Snapshot = {};
  const baseline: Snapshot = previous
    ? JSON.parse(
        gunzipSync(Buffer.from(previous.packed, "base64"), {
          maxOutputLength: 16000000,
        }).toString()
      )
    : {};
  const published = edition(state);
  const release = [published, feed.release].find(
    (x) => x && fresh(x, clock, 14)
  );
  const stories: Story[] = [];
  const signatures = new Set<string>();
  let dated = 0;
  const knownRecent = previous && fresh(previous.day, clock, 14);
  for (const series of feed.series) {
    const { label, unit } = series;
    const points = series.points.filter(([p]) => p <= today);
    if (!points.length) continue;
    const key = hash([series.key, unit]);
    const before = baseline[key];
    values[key] = points;
    const signature = hash(points);
    signatures.add(signature);
    const changed = !!before && hash(before) !== signature;
    const priorValues = changed ? new Map(before) : undefined;
    const corrected = priorValues
      ? points.findLast(
          ([p, v]) => priorValues.has(p) && priorValues.get(p) !== v
        )
      : undefined;
    const revision = !!corrected;
    const [period, value] = corrected ?? points[points.length - 1];
    const daily = period.length === 10;
    const direct = !revision && daily && fresh(period, clock, 14);
    // Use the older bound of the interval when the exact revision day is unknown.
    const verified = changed && knownRecent ? previous.day : undefined;
    const updated = verified ?? (changed || !before ? release : undefined);
    if (!direct && !updated) continue;
    if (
      direct
        ? fresh(period, clock, days)
        : updated && fresh(updated, clock, days)
    )
      dated++;
    const basis = direct ? undefined : verified ? "comparison" : "edition";
    const observed = direct ? period : updated!;
    const previousPoint: Point | undefined = revision
      ? [period, priorValues!.get(period)!]
      : daily
        ? points.find(
            ([d]) =>
              d ===
              new Date(Date.parse(period) - 7 * 86400000)
                .toISOString()
                .slice(0, 10)
          )
        : period.length === 7
          ? points.find(
              ([d]) =>
                d === String(Number(period.slice(0, 4)) - 1) + period.slice(4)
            )
          : points.at(-2);
    if (!previousPoint) continue;
    const [prior, old] = previousPoint;
    if (
      !revision &&
      period.length === 4 &&
      Number(period) - Number(prior) !== 1
    )
      continue;
    if (value === old || !Number.isFinite(old)) continue;
    const earlier = points.slice(0, -1).map((p) => p[1]);
    const record =
      !revision &&
      earlier.length >= 5 &&
      (value > Math.max(...earlier) || value < Math.min(...earlier));
    const pct = old === 0 ? undefined : Math.abs(((value - old) / old) * 100);
    if (
      !revision &&
      !record &&
      (pct === undefined || pct < 10 || earlier.length < 2)
    )
      continue;

    if (!revision && Math.abs(old) < 5 && Math.abs(value) < 5 && !record)
      continue;
    const trend = value > old ? "subiu" : "desceu";
    const note = record
      ? (value > old ? "máximo" : "mínimo") + " da série desde " + points[0][0]
      : revision
        ? "revisão do valor de " + period
        : trend + " face a " + prior;
    const measure = (v: number) => format(v) + (unit ? " " + unit : "");
    const facts = revision
      ? "Para " +
        period +
        ", o valor anteriormente registado era " +
        measure(old) +
        ". A série indica agora " +
        measure(value) +
        "."
      : "Em " +
        period +
        ", o indicador atingiu " +
        measure(value) +
        ", contra " +
        measure(old) +
        " em " +
        prior +
        ".";
    const delta =
      pct !== undefined && old > 0 && value >= 0
        ? " Variação de " + format(((value - old) / old) * 100) + "%."
        : " Diferença de " + measure(value - old) + ".";
    const magnitude = revision || record ? 19 : (pct ?? 0) >= 25 ? 17 : 14;
    stories.push({
      slug,
      key: "serie-" + key + "-" + hash([period, value, prior, old]),
      kind: revision
        ? "Revisão retroactiva"
        : record
          ? "Recorde"
          : "Variação anormal",
      related: [],
      observed,
      basis,
      period: revision ? period : prior + " a " + period,
      edition: signature,
      headline: label.slice(0, 115) + " · " + note,
      facts: label + ". " + facts + delta,
      context:
        (basis === "comparison"
          ? "Os valores mudaram entre as leituras de " +
            observed +
            " e " +
            today +
            ". "
          : basis === "edition"
            ? "A edição foi actualizada em " +
              observed +
              ". A comparação é histórica. "
            : "") +
        (revision
          ? "Que correcção motivou a alteração e como afecta os resultados divulgados?"
          : "Que factores explicam a variação e que grupos ou territórios mais contribuíram?"),
      limits:
        "Pista para verificação. Conferir cobertura, períodos incompletos, alterações metodológicas e valores provisórios. A data da edição não é a data dos factos.",
      next: "Consultar a fonte primária, confrontar com os períodos homólogos e pedir a decomposição dos valores.",
      links: [link],
      scores: [16, magnitude, revision ? 18 : 16, 14, 16],
    });
  }
  for (const item of previous?.deferred ?? []) {
    if (
      fresh(item.observed, clock, 14) &&
      !stories.some((x) => x.key === item.key) &&
      signatures.has(item.edition)
    )
      stories.push(item);
  }
  if (!feed.partial && Object.keys(values).length) {
    r.snapshots ??= {};
    const packed = gzipSync(JSON.stringify(values), { level: 3 }).toString(
      "base64"
    );
    r.snapshots[slug] = {
      day: today,
      packed,
      deferred:
        days === 7
          ? stories.filter((x) => !fresh(x.observed, clock, 7)).slice(0, 4)
          : undefined,
    };
  }
  const score = (s: Story) => s.scores.reduce((a, b) => a + b, 0);
  return {
    dated,
    stories: stories
      .filter((x) => fresh(x.observed, clock, days))
      .sort((a, b) => score(b) - score(a) || b.period.localeCompare(a.period))
      .slice(0, 4),
  };
}
