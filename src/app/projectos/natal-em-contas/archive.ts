import source from "./data/levantamento.json";

export const slug = "natal-em-contas";
export const base = `/projectos/${slug}`;
export const catalog = `${base}/contratos`;
export const excel = `${base}/levantamento.xlsx`;
export const nav = [
  { label: "Síntese", href: base },
  { label: "Pesquisar contratos", href: catalog },
  { label: "Metodologia e fontes", href: `${base}/metodo` },
];
export const { edition, date, method } = source;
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
      /^(?:de|d[ao]s?|e)$/.test(word)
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
export const records = source.records.map((row) => {
  const places = distinct(row.municipalities.map(municipality));
  const procedure = row.procedure || "Por apurar";
  return {
    ...row,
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
        row.buyer,
        row.supplier,
        row.artists,
        row.note,
        row.locator,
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
  return value ? day.format(new Date(value + "T12:00:00Z")) : "Por apurar";
}
export function seasonAmount(r: Contract) {
  if (r.group !== "indexado" || r.scope === "Apoio social") return null;
  return r.scope === "Quadra" ? r.amount : r.seasonAmount;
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
  const words = fold(values(query, "q")[0] || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return records.filter((r) => {
    const signed = r.signed?.slice(0, 4);
    return (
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
    [r.additionalUrl, "Fonte complementar"],
    [r.baseUrl, "Ficha no Portal BASE"],
    [r.source, "Fonte consultada"],
    [r.placeSource, "Fonte territorial"],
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
