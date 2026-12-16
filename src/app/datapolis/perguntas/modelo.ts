export type Cell = string | number | null;
export type Column = [string, "text" | "number" | "date" | "link", string];
export type Datum = {
  id: string;
  kind: "series" | "table";
  title: string;
  unit?: string;
  terms?: string;
  columns?: Column[];
  rows: Cell[][];
  source: string;
  note: string;
  dynamic?: "demografia";
  live?:
    | "mortalidade"
    | "natal"
    | "casos"
    | "cada"
    | "erc"
    | "patrimonio"
    | "associacoes"
    | "federado";
  allowed?: (typeof operations)[number][];
  additive?: number[];
};
export type Entry = Pick<
  Datum,
  | "id"
  | "kind"
  | "title"
  | "unit"
  | "columns"
  | "terms"
  | "live"
  | "allowed"
  | "additive"
> & {
  project: string;
  entities?: string;
  first?: string;
  last?: string;
};
export type Project = { slug: string; title: string; href: string };
export type Catalogue = {
  edition: string;
  date: string;
  projects: Project[];
  entries: Entry[];
};
export const operations = [
  "ultimo",
  "minimo",
  "maximo",
  "comparar",
  "diferenca",
  "contar",
  "somar",
  "listar",
] as const;
export type Plan = {
  window?: { index: number; total?: number; label?: string };
  project: string;
  id: string;
  other: string;
  otherProject: string;
  op: (typeof operations)[number];
  column: number;
  subjectColumn?: number;
  from: string;
  to: string;
  filters: { column: number; value: string }[];
};
export type Proof = {
  otherSource?: string;
  otherTitle?: string;
  title: string;
  sentence: string;
  project: string;
  projectHref: string;
  source: string;
  note: string;
  columns: Column[];
  rows: Cell[][];
  points: [string, number][];
  unit: string;
  highlight: string[];
  edition: string;
  date: string;
  href: string;
  period: string;
};
export type Answer = {
  text: string;
  proof?: string;
  title?: string;
  project?: string;
  period?: string;
  date?: string;
  columns?: Column[];
  rows?: Cell[][];
  points?: [string, number][];
  unit?: string;
  highlight?: string[];
  via?: "IA" | "directa";
  suggestions?: Array<{
    project: string;
    id: string;
    title: string;
    projectTitle: string;
  }>;
};
export const fold = (s: string) =>
  s
    .toLocaleLowerCase("pt")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export const num = (v: number) =>
  new Intl.NumberFormat("pt-PT", { maximumFractionDigits: 2 }).format(v);
export const value = (n: number, u?: string) =>
  num(n) + (u ? (u === "%" || u === "Percentagem" ? "%" : " " + u) : "");
export const showDate = (s: string) =>
  s.replace(/^(\d{4})-(\d{2})-(\d{2})$/, "$3/$2/$1");

// Internal cursor, never supplied by a generated plan. Normal answers keep
// their original all-or-error semantics and cannot count just one partition.
export function portion<T>(p: Plan, items: T[], size: number): T[] {
  const w = p.window;
  if (!w) return items;
  w.total = Math.max(1, Math.ceil(items.length / size));
  if (w.index >= w.total) throw Error("Unknown source partition");
  return items.slice(w.index * size, (w.index + 1) * size);
}
