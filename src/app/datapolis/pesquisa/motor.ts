import { records, slugs } from "./fontes";
import { tradicional } from "@/projectos/ortografia/grafia";

type Data = { slug: string; raw: string; folded: string };

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
type Edition = { data: Data[]; unavailable: string[]; expires: number };
let cached: Edition | undefined, loading: Promise<Edition> | undefined;
async function refresh() {
  const data: Data[] = [],
    unavailable: string[] = [];
  const queue = slugs.slice();
  const deadline = AbortSignal.timeout(10500);
  await Promise.all(
    Array.from({ length: 7 }, async () => {
      while (queue.length) {
        const slug = queue.shift()!;
        const { raw, partial } = await records(
          slug,
          AbortSignal.any([deadline, AbortSignal.timeout(4500)])
        );
        if (partial) {
          unavailable.push(slug);
          const old = cached?.data.find((x) => x.slug === slug);
          if (old && old.raw.length > raw.length) {
            data.push(old);
            continue;
          }
        }
        const folded = raw
          .replace(/[^\x00-\x7f]/g, (c) => fold(c).charAt(0) || " ")
          .toLowerCase();
        data.push({ slug, raw, folded });
      }
    })
  );
  cached = {
    data,
    unavailable,
    expires: Date.now() + (unavailable.length ? 300000 : 21600000),
  };
  return cached;
}
function load() {
  if (cached && cached.expires > Date.now()) return cached;
  return (loading ??= refresh().finally(() => {
    loading = undefined;
  }));
}
const ignore = new Set([
  "a",
  "as",
  "o",
  "os",
  "e",
  "de",
  "da",
  "do",
  "das",
  "dos",
  "em",
  "na",
  "no",
  "nas",
  "nos",
  "por",
  "para",
  "com",
]);
function terms(q: string) {
  const tokens = q.toLowerCase().match(/[a-zÀ-ÿ0-9]+/gi) ?? [];
  return tokens
    .filter((t) => !ignore.has(t))
    .map((t) => Array.from(new Set([fold(t), fold(tradicional(t))])));
}
function match({ folded, raw }: Data, groups: string[][]) {
  let best = "",
    rank = -1;
  const first = groups[0];
  for (const word of first) {
    let cursor = 0;
    while (cursor < folded.length) {
      const pos = folded.indexOf(word, cursor);
      if (pos < 0) break;
      cursor = pos + word.length;
      if (pos && /[a-z0-9]/.test(folded[pos - 1])) continue;
      const left = folded.lastIndexOf("\n", pos) + 1;
      const end = folded.indexOf("\n", pos);
      const right = end < 0 ? folded.length : end;
      cursor = right + 1;
      const line = folded.slice(left, right);
      const words = line.split(/[^a-z0-9]+/).filter(Boolean);
      const strengths = groups.map((opts) =>
        opts.some((t) => words.includes(t))
          ? 2
          : opts.some(
                (t) => t.length >= 4 && words.some((w) => w.startsWith(t))
              )
            ? 1
            : 0
      );
      if (strengths.includes(0)) continue;
      const score =
        Math.min(...strengths) * 10000 +
        (words.length === groups.length ? 1000 : 0) -
        line.length;
      if (score > rank) {
        rank = score;
        let start = Math.max(left, pos - 48);
        while (start > left && raw[start - 1] !== " ") start--;
        let stop = Math.min(start + 145, right);
        while (stop < right && raw[stop] !== " ") stop++;
        best =
          (start > left ? "…" : "") +
          raw.slice(start, stop) +
          (right > stop ? "…" : "");
        if (score > 19900) return best;
      }
    }
  }
  return best;
}
export async function lookup(query: string) {
  const groups = terms(query);
  if (
    !groups.length ||
    groups.length > 12 ||
    !groups.some((g) => g[0].length >= 3)
  )
    return { hits: {}, unavailable: [] };
  groups.sort((a, b) => b[0].length - a[0].length);
  const hits: Record<string, string> = {};
  const { data, unavailable } = await load();
  for (const db of data) {
    const found = match(db, groups);
    if (found) hits[db.slug] = tradicional(found);
  }
  return { hits, unavailable };
}
