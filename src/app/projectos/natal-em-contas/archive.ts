import { entidade } from "./editorial";
import { tradicional } from "@/projectos/ortografia/grafia";
import daily from "./data/impic-diario.json";
import december15 from "./data/actualizacao-15-dezembro.json";
import december12 from "./data/actualizacao-12-dezembro.json";
import sector from "./data/sector-local.json";
import directoryData from "./data/entidades.json";
import {
  attachParties,
  createDirectory,
  documentedValue,
  entityOptions,
  partyFilters,
  partyMatches,
  buyerKind,
} from "./parties";
import current from "./data/actualizacao-06-dezembro.json";
import latest from "./data/actualizacao-04-dezembro.json";
import source from "./data/levantamento.json";
import additions from "./data/novos.json";
import update from "./data/actualizacao-dezembro.json";
import review from "./data/reparticoes.json";

export const slug = "natal-em-contas";
export const base = `/projectos/${slug}`;
export const headerImage = {
  src: `${base}/praca-em-festa.webp`,
  alt: "Ilustração de uma praça portuguesa com uma árvore de Natal iluminada e fogo-de-artifício sobre a torre do relógio.",
};
export const catalog = `${base}/contratos`;
export const excel = `${base}/levantamento.xlsx`;
export const nav = [
  { label: "Síntese", href: base },
  { label: "Pesquisar contratos", href: catalog },
  { label: "Mapas", href: base + "/mapas" },
  { label: "Metodologia e fontes", href: `${base}/metodo` },
];
export const { edition } = source;
export const date = daily.date;

const methodUpdates: Record<string, string> = {
  ...update.methodUpdates,
  ...latest.methodUpdates,
  ...current.methodUpdates,
  ...december12.methodUpdates,
  ...december15.methodUpdates,
  ...daily.methodUpdates,
};
export const method = [
  ...source.method.map(([title, detail]) => [
    title,
    methodUpdates[title] ?? detail,
  ]),
  update.method,
  latest.method,
  current.method,
  ...sector.method,
  december12.method,
  december15.method,
  daily.method,
  [
    "Repartição por edição",
    methodUpdates["Repartição por edição"] ?? review.method,
  ],
];
type Allocation = {
  kind: string;
  base: number | null;
  editions: number | null;
  documented: number | null;
  note: string;
  source: string | null;
};
const allocations: Partial<Record<string, Allocation>> = {
  ...review.contracts,
  ...latest.allocations,
  ...current.allocations,
  ...december15.allocations,
};
export const allocationLabels: Record<string, string> = {
  season: "Média estimada para a quadra",
  package: "Média por ciclo do programa completo",
  option: "Média condicionada à prorrogação",
  exact: "Parcela documentada da quadra",
  annual: "Preço anual do conjunto de eventos",
  limit: "Limite do caderno de encargos",
  review: "Repartição por edição",
};
export function mean(a?: Allocation | null) {
  return a?.base != null && a.editions ? Math.round(a.base / a.editions) : null;
}
const municipalPrefix =
  /^(?:munic[ií]pio|c[âa]mara municipal)\s+(?:de|d[ao]s?)\s+/i;

export function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-PT");
}
export function municipality(name: string) {
  return name
    .replace(municipalPrefix, "")
    .trim()
    .toLocaleLowerCase("pt-PT")
    .replace(/[a-zà-öø-ÿ]+/gi, (word) =>
      /^(?:de|d[ao]s?|[ao]s?|e)$/.test(word)
        ? word
        : word[0].toLocaleUpperCase("pt-PT") + word.slice(1)
    );
}
export function distinct(values: string[]) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, "pt")
  );
}
const pieces = new Set([
  "Contrato",
  "Caderno de encargos",
  "Contrato e caderno de encargos",
  "Minuta publicada",
]);
const supplement = additions;
const revisedIds = new Set(supplement.map((r) => r.id));
const previous = [
  ...source.records.filter((r) => !revisedIds.has(r.id)),
  ...supplement,
];
const replacedKeys = new Set(update.replacedKeys);
const decemberRecords = [
  ...previous.filter((r) => !replacedKeys.has(r.key)),
  ...update.records,
];
const replacedInLatest = new Set(latest.replacedKeys);
const throughFourth = [
  ...decemberRecords.filter((row) => !replacedInLatest.has(row.key)),
  ...latest.records,
];
const replacedInCurrent = new Set<string>(current.replacedKeys);
const december = [
  ...throughFourth.filter((row) => !replacedInCurrent.has(row.key)),
  ...current.records,
];
const sectorIds = new Set(sector.records.map((row) => row.id));
const beforeReview = [
  ...december.filter((row) => !sectorIds.has(row.id)),
  ...sector.records,
];
const replacedInReview = new Set<string>(december12.replacedKeys);
const throughTwelfth = [
  ...beforeReview.filter((row) => !replacedInReview.has(row.key)),
  ...december12.records,
];
const replacedByBase = new Set<string>(december15.replacedKeys);
const previousBase = [
  ...throughTwelfth.filter((row) => !replacedByBase.has(row.key)),
  ...december15.records,
];
// Keep the signed-off historical layers intact and apply the rolling BASE update once.
const replacedByDaily = new Set<string>(daily.replacedKeys);
const dataset = [
  ...previousBase.filter((row) => !replacedByDaily.has(row.key)),
  ...daily.records,
];
const seenContracts = new Set<string>();
for (const row of dataset) {
  if (seenContracts.has(row.id)) throw new Error("Duplicate BASE contract");
  if (row.group === "indexado" && (row.amount == null || !Number.isSafeInteger(row.amount) || row.amount < 0))
    throw new Error("Invalid indexed BASE amount");
  seenContracts.add(row.id);
}
const originalDirectory = createDirectory({
  entities: { ...directoryData.entities, ...december12.entities, ...december15.entities, ...daily.entities },
  buyers: { ...directoryData.buyers, ...december12.buyers, ...december15.buyers, ...daily.buyers },
  contracts: { ...directoryData.contracts, ...december12.contracts, ...december15.contracts, ...daily.contracts },
}, dataset);
export const records = dataset.map((row) => {
  const parties = attachParties(originalDirectory, row.id);
  const allocation = allocations[row.id] ?? null;
  const places = distinct(row.municipalities.map(municipality));
  const procedure = row.procedure || "Por apurar";
  return {
    ...row,
    subject: tradicional(row.subject),
    parties,
    allocation,
    seasonAmount: allocation?.documented ?? row.seasonAmount,
    seasonBasis:
      allocation?.documented != null ? allocation.note : row.seasonBasis,
    places,
    procedure,
    routeKey: row.key.replace(/\//g, "-"),
    hasPiece: Boolean(
      row.document && row.documentType && pieces.has(row.documentType)
    ),
    search: fold(
      [
        row.id,
        row.subject,
        tradicional(row.subject),
        row.buyer,
        row.supplier,
        ...[...parties.buyerIds, ...parties.supplierIds].map((id) =>
          originalDirectory.names.get(id)
        ),
        ...parties.types,
        ...parties.towns,
        row.artists,
        row.note,
        row.locator,
        allocation?.note,
        allocation && allocationLabels[allocation.kind],
        row.category,
        row.scope,
        row.cpv,
        row.state,
        procedure,
        ...places,
      ]
        .filter(Boolean)
        .join(" ")
    ),
  };
});
// Conservar a pesquisa e a impressão digital da edição original.
export const directory = {
  ...originalDirectory,
  names: new Map(Array.from(originalDirectory.names, ([id, name]) => [id, entidade(name)] as const)),
};
export function originalContract(id: string) {
  return dataset.find(row => row.id === id);
}
export const partyOptions = entityOptions(directory, records);
export type Contract = (typeof records)[number];
export const indexed = records.filter((r) => r.group === "indexado");
export const pending = records.filter((r) => r.group === "pista");
export const unknownPlace = "Sem concelho individualizado";
export const places = distinct(records.flatMap((r) => r.places));
if (records.some((r) => !r.places.length)) places.push(unknownPlace);
const currency = new Intl.NumberFormat("pt-PT", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
});
const day = new Intl.DateTimeFormat("pt-PT", {
  dateStyle: "long",
  timeZone: "UTC",
});

export function euros(cents: number | null) {
  return cents == null ? "Por apurar" : currency.format(cents / 100);
}
export function formatDate(value: string | null) {
  return value ? tradicional(day.format(new Date(value + "T12:00:00Z"))) : "Por apurar";
}
export function seasonAmount(r: Contract) {
  if (r.group !== "indexado" || r.scope === "Apoio social") return null;
  return r.scope === "Quadra" ? r.amount : r.seasonAmount;
}
export function seasonEstimate(r: Contract) {
  return r.group === "indexado" &&
    r.scope === "Misto/plurianual" &&
    r.allocation?.kind === "season"
    ? mean(r.allocation)
    : null;
}
export function countsForTown(r: Contract) {
  return (
    r.group === "indexado" &&
    r.scope === "Quadra" &&
    r.amount != null &&
    r.places.length === 1
  );
}
export function sum(
  rows: Contract[],
  value: (r: Contract) => number | null = (r) => r.amount
) {
  return rows.reduce((acc, r) => acc + (value(r) ?? 0), 0);
}
export type Query = Record<string, string | string[] | undefined>;
export function values(query: Query, key: string): string[] {
  const value = query[key];
  return Array.isArray(value) ? value.filter(Boolean) : value ? [value] : [];
}
export function href(path: string, query: Query = {}) {
  const params = new URLSearchParams();
  for (const key of Object.keys(query))
    for (const v of values(query, key)) params.append(key, v);
  return params.size ? `${path}?${params}` : path;
}
export function selectRows(query: Query) {
  const towns = values(query, "concelho"),
    procedures = values(query, "procedimento"),
    categories = values(query, "categoria");
  const year = values(query, "ano")[0],
    scope = values(query, "ambito")[0];
  const selected = Object.fromEntries(
    partyFilters.map((k) => [k, values(query, k)])
  );
  const words = fold(values(query, "q")[0] || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return records.filter((r) => {
    const signed = r.signed?.slice(0, 4);
    return (
      partyMatches(r, selected) &&
      (query.valor !== "documentado" || documentedValue(r) != null) &&
      (query.unico !== "1" || r.parties.supplierIds.length === 1) &&
      (query.autarquico !== "1" || r.parties.singleTown != null) &&
      (!query.grupotipo || buyerKind(r) === query.grupotipo) &&
      (!towns.length ||
        towns.some((p) =>
          p === unknownPlace
            ? !r.places.length
            : r.places.includes(municipality(p))
        )) &&
      (!procedures.length || procedures.includes(r.procedure)) &&
      (!categories.length || categories.includes(r.category)) &&
      (!scope || scope === r.scope) &&
      (!year ||
        (year === "anteriores"
          ? signed && signed < edition.slice(0, 4)
          : signed === year)) &&
      (query.documentos !== "1" || r.hasPiece) &&
      (query.agregado !== "1" || countsForTown(r)) &&
      words.every((word) => r.search.includes(word))
    );
  });
}
export function sorted(rows: Contract[], by?: string) {
  return rows.slice().sort((a, b) => {
    if (by === "entidade")
      return (
        a.buyer.localeCompare(b.buyer, "pt") ||
        a.subject.localeCompare(b.subject, "pt")
      );
    if (by === "valor" || by === "menor") {
      if (a.amount == null || b.amount == null)
        return Number(a.amount == null) - Number(b.amount == null);
      return by === "valor" ? b.amount - a.amount : a.amount - b.amount;
    }
    return (
      (b.published || "").localeCompare(a.published || "") ||
      (b.signed || "").localeCompare(a.signed || "") ||
      a.buyer.localeCompare(b.buyer, "pt")
    );
  });
}
export function rankingByTown() {
  const groups = new Map<
    string,
    { name: string; count: number; amount: number }
  >();
  for (const r of indexed.filter(countsForTown)) {
    const name = r.places[0];
    const group = groups.get(name) || { name, count: 0, amount: 0 };
    group.count++;
    group.amount += r.amount ?? 0;
    groups.set(name, group);
  }
  return Array.from(groups.values())
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, "pt"))
    .slice(0, 10);
}
export function labelledSources(r: Contract) {
  const candidates: [string | null, string][] = [
    [
      r.document,
      r.document === r.baseUrl
        ? "Ficha no Portal BASE"
        : r.documentType || "Documento consultado",
    ],
    [r.allocation?.source ?? null, "Fonte da repartição por edição"],
    [r.additionalUrl, "Fonte complementar"],
    [r.baseUrl, "Ficha no Portal BASE"],
    [r.source, "Fonte consultada"],
    [r.placeSource, "Fonte territorial"],
    ...r.parties.buyerIds.map((id): [string | null,string]=>[directory.profiles.get(id)?.source ?? null,"Natureza e vínculo da entidade adjudicante"]),
    ...r.extraSources.map((u, i): [string, string] => [
      u,
      `Documento complementar ${i + 1}`,
    ]),
  ];
  const seen = new Set<string>();
  return candidates.flatMap(([raw, label]) => {
    if (!raw) return [];
    try {
      const url = new URL(raw);
      if (!["http:", "https:"].includes(url.protocol)) return [];
      url.searchParams.sort();
      if (seen.has(url.href)) return [];
      seen.add(url.href);
      return [{ href: raw, label }];
    } catch {
      return [];
    }
  });
}
