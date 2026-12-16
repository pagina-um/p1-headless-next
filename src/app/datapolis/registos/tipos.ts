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
export const fields = [
  "Tipo",
  "Descrição",
  "Código de procedimento",
  "Anúncio",
  "Prazo de execução",
  "Fundamentação",
  "Preço base",
  "Preço efectivo declarado",
  "Estado",
  "Documento",
  "Alterações",
  "Propostas por lote",
  "Decisão de adjudicação",
  "Fecho",
  "Regime",
  "Observações",
  "Descrição CPV",
  "Acordo-quadro",
  "Alterações de prazo",
  "Alterações de preço",
  "Histórico",
];

export const detailColumns: Column[] = fields.map((name, i) => {
  const money = i === 6 || i === 7;
  return [
    name,
    money
      ? "number"
      : i === 9
        ? "link"
        : i === 12 || i === 13
          ? "date"
          : "text",
    money ? "€" : "",
  ];
});
export const contractSheet: Entry = {
  ...contracts,
  columns: [...contracts.columns!, ...detailColumns],
};
export function withDetails(native: string) {
  return !native.trim() || /^\d{1,8}$/.test(native.trim());
}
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
  fingerprints: string[];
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

export const placeColumns: Column[] = [
  ["Identificador territorial", "text", ""],
  ["Código do concelho", "text", ""],
  ["Região", "text", ""],
  ["Sub-região", "text", ""],
  ["Ilha", "text", ""],
  ["Unidade superior", "text", ""],
  ["Área territorial", "number", "km²"],
  ["Freguesias", "number", "freguesias"],
  ["Latitude", "number", "graus"],
  ["Longitude", "number", "graus"],
  ["Primeiro ano do território", "date", ""],
  ["Último ano do território", "date", ""],
];
export function recordEntry(e: Entry): Entry {
  if (
    e.project === "atlas-demografico" &&
    e.id.startsWith("ine-") &&
    e.live === "federado" &&
    e.columns?.length === 5
  )
    return { ...e, columns: [...e.columns, ...placeColumns] };
  return e;
}
