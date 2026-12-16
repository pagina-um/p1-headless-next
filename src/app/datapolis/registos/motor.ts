import { createHash } from "node:crypto";
import { getDatum } from "../perguntas/dados";
import { SourceScope } from "../perguntas/federados";
import {
  fold,
  type Catalogue,
  type Cell,
  type Column,
  type Entry,
  type Plan,
} from "../perguntas/modelo";
import {
  columns,
  contracts,
  type Query,
  type Filter,
  type Evidence,
  type Result,
} from "./tipos";
import { list } from "./base";

export function check(
  ok: unknown,
  reason = "Verifique os campos seleccionados."
): asserts ok {
  if (!ok) throw new SourceScope(reason);
}
const empty = (v: Cell) => v == null || (typeof v === "string" && !v.trim());
const clean = (v: Cell) =>
  String(v)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
const fiscal = (c: Column) => /\b(nif|nipc)\b/.test(fold(c[0]));
function tax(v: Cell) {
  const id = String(v).trim().replace(/^PT/i, "").replace(/[. -]/g, "");
  if (!/^[56789]\d{8}$/.test(id)) return "";
  const n =
    11 -
    (Array.from(id.slice(0, 8)).reduce(
      (n, d, i) => n + (9 - i) * Number(d),
      0
    ) %
      11);
  return Number(id[8]) === (n > 9 ? 0 : n) ? id : "";
}
function comparison(f: Filter, cs: Column[]) {
  const { mode, column: i } = f,
    term = clean(f.value),
    numeric = mode === "min" || mode === "max";
  check(i === -1 || cs[i]);
  check(
    !numeric || cs[i]?.[1] === "number",
    "Seleccione um campo numérico para indicar um limite."
  );
  check(
    !!term || mode === "empty" || mode === "filled",
    "Indique um valor ou escolha o filtro sem valor."
  );
  const n = Number(term.replace(",", "."));
  check(!numeric || Number.isFinite(n), "Valor numérico inválido.");
  const match = (v: Cell) => {
    if (mode === "empty") return empty(v);
    if (empty(v)) return false;
    if (mode === "filled") return true;
    if (numeric)
      return typeof v === "number" && (mode === "min" ? v >= n : v <= n);
    if (typeof v === "number" && mode === "equal") return v === n;
    if (mode === "equal" && i >= 0 && fiscal(cs[i]) && tax(term))
      return String(v)
        .split("|")
        .some((k) => tax(k) === tax(term));
    const s = clean(v);
    return mode === "equal"
      ? s === term
      : s.includes(typeof v === "number" ? term.replace(",", ".") : term);
  };
  return (r: Cell[]) => (i < 0 ? r.some(match) : match(r[i]));
}
export type Data = { info: Evidence; rows: Cell[][]; keys: number[] };
export async function collect(c: Catalogue, e: Entry, q: Query): Promise<Data> {
  const project = c.projects.find((p) => p.slug === e.project);
  check(project, "Base fora do catálogo.");
  const base = e.id === contracts.id && e.project === contracts.project;
  const w: NonNullable<Plan["window"]> = { index: q.part };
  const plan: Plan = {
    project: e.project,
    id: e.id,
    op: "listar",
    column: -1,
    from: q.year,
    to: q.year,
    other: "",
    otherProject: "",
    filters: [],
    window: w,
  };
  if (e.id === "diagnosticos-unidades") {
    const code = q.filters.find(
      (f) => f.column === 2 && f.value && ["contains", "equal"].includes(f.mode)
    );
    if (code && fold(code.value)) plan.filters.push(code);
  }
  const purchase = base ? await list(q) : null;
  const d = purchase?.data ?? (await getDatum(e, plan, c));
  const cs = columns(d),
    date = cs.findIndex((c) => c[1] === "date");
  check(
    !q.year || date >= 0,
    "O quadro não tem um período. Use um filtro de campo."
  );
  check(q.keys.every((i) => !!cs[i]) && new Set(q.keys).size === q.keys.length);
  const tests = q.filters.map((f) => comparison(f, cs));
  const rows = d.rows.filter((r) => {
    if (r.length !== cs.length) throw Error("Schema mismatch");
    return (
      (!q.year || String(r[date]).slice(0, 4) === q.year) &&
      tests.every((t) => t(r))
    );
  });
  if (!base)
    check(w.index < (w.total ?? 1), "A parte seleccionada já não existe.");
  const info: Evidence = {
    title: d.title,
    id: e.id,
    project: project.title,
    href: project.href,
    source: d.source,
    note: d.note,
    columns: cs,
    part: q.part,
    parts: base ? purchase?.parts : (w.total ?? 1),
    more: purchase?.more ?? q.part + 1 < (w.total ?? 1),
    scope: w.label || q.year || "",
    read: d.rows.length,
    found: rows.length,
    matched: 0,
    unkeyed: 0,
  };
  return { info, rows, keys: q.keys };
}
function kind(c: Column) {
  if (fiscal(c)) return "nipc";
  if (c[1] === "date") return "date";
  if (c[1] === "link") return "link";
  if (c[1] === "number") return "measure";
  return "literal";
}
function values(v: Cell, t: string) {
  if (empty(v)) return [];
  if (t === "nipc")
    return Array.from(new Set(String(v).split("|").map(tax).filter(Boolean)));
  const s = String(v).normalize("NFC").trim();
  if (t === "date")
    return /^\d{4}(?:-\d\d(?:-\d\d)?|-Q[1-4]|[–/]\d{4})?$/.test(s) ? [s] : [];
  if (t === "link") return /^https?:\/\//i.test(s) ? [s] : [];
  if (
    !fold(s) ||
    /^(desconhecid[oa]|sem (dados|informacao|identificacao)|n d|n a|anonimo|nao (aplicavel|disponivel|identificado)|null|total|outros|outras)$/.test(
      fold(s)
    )
  )
    return [];
  return [s.toLowerCase().replace(/\s+/g, " ")];
}
export function combine(
  left: Data,
  right: Data | undefined,
  page: number,
  c: Pick<Catalogue, "date" | "edition">,
  expected?: string
): Result {
  const sides = right ? [left, right] : [left];
  const sources = sides.map((s) => s.info);
  const fingerprints = sides.map((side) => {
    const hash = createHash("sha256").update(
      JSON.stringify([c.edition, side.info, side.keys])
    );
    for (const r of side.rows) hash.update(JSON.stringify(r));
    return hash.digest("hex");
  });
  const digest = createHash("sha256")
    .update(JSON.stringify(fingerprints))
    .digest("hex");
  check(
    !expected || expected === digest,
    "Os dados mudaram. Recomece a consulta para manter a mesma edição."
  );
  let total = 0,
    literal = false,
    size = 0;
  const rows: Cell[][] = [],
    skip = page * 20;
  function output(r: Cell[]) {
    const length = Buffer.byteLength(JSON.stringify(r));
    check(
      size + length <= 3000000,
      "O resultado ultrapassa o limite de transmissão. Delimite a consulta."
    );
    size += length;
    rows.push(r);
  }
  if (!right) {
    total = left.rows.length;
    for (const r of left.rows.slice(skip, skip + 20)) output(r);
  } else {
    check(
      left.keys.length && left.keys.length === right.keys.length,
      "Escolha o mesmo número de chaves nas duas bases."
    );
    const kinds = left.keys.map((k, i) => {
      const t = kind(left.info.columns[k]);
      check(
        t !== "measure" && t === kind(right.info.columns[right.keys[i]]),
        "Use chaves do mesmo tipo. Montantes e contagens não identificam entidades."
      );
      if (t === "literal") literal = true;
      return t;
    });
    const keys = (side: Data, r: Cell[]) => {
      let result = [""];
      side.keys.forEach((k, i) => {
        const vals = values(r[k], kinds[i]);
        check(
          result.length * vals.length <= 10000,
          "Demasiadas entidades por linha. Delimite as chaves."
        );
        result = result.flatMap((str) =>
          vals.map((v) => str + v.length + ":" + v)
        );
      });
      if (!result.length) side.info.unkeyed++;
      return result;
    };
    const index = new Map<string, number[]>(),
      matched = new Set<number>();
    right.rows.forEach((r, i) => {
      for (const key of keys(right, r)) {
        const bucket = index.get(key);
        if (bucket) bucket.push(i);
        else index.set(key, [i]);
      }
    });
    const seen = new Set<string>();
    for (const r of left.rows) {
      const ks = keys(left, r).filter((k) => index.has(k));
      if (!ks.length) continue;
      left.info.matched++;
      for (const k of ks)
        if (!seen.has(k)) {
          seen.add(k);
          for (const i of index.get(k)!) matched.add(i);
        }
      // Index lists retain source order. A pair with several common NIPCs
      // counts once. Never allocate the cartesian product of the tables.
      const hits =
        ks.length === 1
          ? index.get(ks[0])!
          : Array.from(new Set(ks.flatMap((k) => index.get(k)!))).sort(
              (a, b) => a - b
            );
      for (
        let i = Math.max(skip - total, 0);
        i < hits.length && rows.length < 20;
        i++
      )
        output([...r, ...right.rows[hits[i]]]);
      total += hits.length;
    }
    right.info.matched = matched.size;
  }
  check(!page || rows.length, "Página inexistente ou edição alterada.");
  return {
    sources,
    rows,
    total,
    page,
    next: skip + rows.length < total,
    digest,
    fingerprints,
    edition: c.edition,
    date: c.date,
    literal,
  };
}
