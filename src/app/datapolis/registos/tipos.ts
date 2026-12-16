import type { Cell, Column, Entry } from "../perguntas/modelo";
export function columns(
  e: Pick<Entry, "columns" | "title" | "unit">
): Column[] {
  return (
    e.columns ?? [
      ["Período", "date", ""],
      [e.title, "number", e.unit ?? ""],
    ]
  );
}
export const contracts: Entry = {
  project: "o-estado-compra",
  id: "contratos-base",
  title: "Contratos individuais do Portal BASE",
  kind: "table",
  columns: [
    ["Contrato BASE", "text", ""],
    ["Publicação", "date", ""],
    ["Celebração", "date", ""],
    ["Objecto", "text", ""],
    ["Adjudicante", "text", ""],
    ["NIPC do adjudicante", "text", ""],
    ["Adjudicatário", "text", ""],
    ["NIPC do adjudicatário", "text", ""],
    ["Preço contratual", "number", "€"],
    ["Procedimento", "text", ""],
    ["Modalidade", "text", ""],
    ["Local de execução", "text", ""],
    ["CPV", "text", ""],
    ["Modificações", "number", ""],
    ["Ficha", "link", ""],
  ],
};
export const matchModes = {
  contains: "Contém",
  equal: "Igual a",
  empty: "Sem valor",
  filled: "Com valor",
  min: "Pelo menos",
  max: "No máximo",
};
export type Filter = {
  column: number;
  mode: keyof typeof matchModes;
  value: string;
};
export type Query = {
  project: string;
  id: string;
  filters: Filter[];
  keys: number[];
  year: string;
  native: string;
  part: number;
};
export type Evidence = {
  project: string;
  id: string;
  title: string;
  href: string;
  source: string;
  note: string;
  columns: Column[];
  part: number;
  parts?: number;
  more: boolean;
  scope: string;
  read: number;
  found: number;
  unkeyed: number;
  matched: number;
};
export type Result = {
  sources: Evidence[];
  rows: Cell[][];
  total: number;
  page: number;
  next: boolean;
  digest: string;
  edition: string;
  date: string;
  literal: boolean;
};
export type Scan = {
  index: number;
  part: number;
  version: string;
  project: string;
  value: string;
};
export type Hit = {
  project: string;
  id: string;
  title: string;
  part: number;
  scope: string;
  count: number;
  issue?: string;
  example?: string;
};
export type Batch = {
  next: Scan | null;
  size: number;
  hits: Hit[];
  read: number;
  done: number;
};
