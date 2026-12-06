export type BuyerProfile = {
  name: string;
  type: string;
  municipalities: string[];
  parish: string | null;
  source?: string | null;
};
type DirectoryData = {
  entities: Record<string, string>;
  buyers: Record<string, BuyerProfile>;
  contracts: Record<string, { b: string[]; s: string[] }>;
};
type Raw = {
  id: string;
  buyer: string;
  supplier: string | null;
  group: string;
  scope: string;
  amount: number | null;
  seasonAmount: number | null;
};
type Directory = ReturnType<typeof createDirectory>;
type Row = Raw & { parties: ReturnType<typeof attachParties> };
export type PartyOption = { value: string; label: string };
export const unknownSupplier = "por-identificar";
export const partyFilters = [
  "municipio",
  "freguesia",
  "tipo",
  "adjudicante",
  "adjudicatario",
] as const;
export const orderText = (a: string, b: string) => a.localeCompare(b, "pt-PT");
const unique = (list: string[]) => Array.from(new Set(list));
const clean = (s: string | null) =>
  (s || "").trim().normalize("NFC").toLocaleLowerCase("pt-PT");

export function createDirectory(input: DirectoryData, rows: Raw[]) {
  const names = new Map(Object.entries(input.entities));
  const profiles = new Map(Object.entries(input.buyers));
  const entries = new Map(Object.entries(input.contracts));
  const known = new Map<string, string | null>();
  for (const [id, label] of Array.from(names)) {
    const key = clean(label);
    known.set(key, known.has(key) ? null : id);
  }
  function fallback(raw: string | null) {
    const key = clean(raw);
    if (!key || /^(?:-|por apurar|desconhecido|não identificado)$/.test(key))
      return [];
    const id = known.get(key) || "designacao-" + key;
    if (!names.has(id)) names.set(id, raw!.trim());
    return [id];
  }
  for (const r of rows) {
    if (!entries.has(r.id))
      entries.set(r.id, { b: fallback(r.buyer), s: fallback(r.supplier) });
  }
  return { names, profiles, entries };
}
export function attachParties(directory: Directory, id: string) {
  const { b, s } = directory.entries.get(id)!;
  const buyers = b.map((k) => directory.profiles.get(k));
  const towns = unique(buyers.flatMap((p) => p?.municipalities || []));
  const types = unique(buyers.map((p) => p?.type || "Por classificar"));
  const parishIds = b.filter((_, i) => buyers[i]?.parish);
  const singleTown =
    towns.length === 1 &&
    buyers.length > 0 &&
    buyers.every((p) => p?.municipalities.length === 1)
      ? towns[0]
      : null;
  return { buyerIds: b, supplierIds: s, towns, types, parishIds, singleTown };
}
export function entityOptions(directory: Directory, rows: Row[]) {
  function choices(
    values: string[],
    label: (value: string) => string
  ): PartyOption[] {
    return unique(values)
      .map((value) => ({ value, label: label(value) }))
      .sort(
        (a, b) => orderText(a.label, b.label) || orderText(a.value, b.value)
      );
  }
  const name = (id: string) => directory.names.get(id) || id;
  const suppliers = choices(
    rows.flatMap((r) => r.parties.supplierIds),
    name
  );
  if (rows.some((r) => !r.parties.supplierIds.length))
    suppliers.push({
      value: unknownSupplier,
      label: "Adjudicatário por identificar",
    });
  return {
    municipio: choices(
      rows.flatMap((r) => r.parties.towns),
      (v) => v
    ),
    freguesia: choices(
      rows.flatMap((r) => r.parties.parishIds),
      (id) => {
        const p = directory.profiles.get(id)!;
        return [p.parish, p.municipalities.join(" e ")]
          .filter(Boolean)
          .join(" · ");
      }
    ),
    tipo: choices(
      rows.flatMap((r) => r.parties.types),
      (v) => v
    ),
    adjudicante: choices(
      rows.flatMap((r) => r.parties.buyerIds),
      name
    ),
    adjudicatario: suppliers,
  };
}
export function documentedValue(r: Raw) {
  if (r.group !== "indexado" || r.scope === "Apoio social") return null;
  return r.scope === "Quadra" ? r.amount : r.seasonAmount;
}
export function partyMatches(r: Row, filters: Record<string, string[]>) {
  const p = r.parties;
  const any = (key: string, values: string[]) =>
    !filters[key]?.length || filters[key].some((v) => values.includes(v));
  return (
    any("municipio", p.towns) &&
    any("freguesia", p.parishIds) &&
    any("tipo", p.types) &&
    any("adjudicante", p.buyerIds) &&
    any(
      "adjudicatario",
      p.supplierIds.length ? p.supplierIds : [unknownSupplier]
    )
  );
}
export function eligibleValue(r: Raw, basis: string) {
  return r.group === "indexado"
    ? basis === "global"
      ? r.amount
      : documentedValue(r)
    : null;
}
export function entityStats(rows: Row[]) {
  return {
    buyers: unique(rows.flatMap((r) => r.parties.buyerIds)).length,
    suppliers: unique(rows.flatMap((r) => r.parties.supplierIds)).length,
  };
}
export function tally(
  rows: Row[],
  keyOf: (r: Row) => string | null,
  basis = "documentado"
) {
  const groups = new Map<
    string,
    { key: string; amount: number; count: number }
  >();
  for (const r of rows) {
    const amount = eligibleValue(r, basis),
      key = keyOf(r);
    if (amount == null || !key) continue;
    const g = groups.get(key) || { key, amount: 0, count: 0 };
    g.amount += amount;
    g.count++;
    groups.set(key, g);
  }
  return Array.from(groups.values()).sort(
    (a, b) => b.amount - a.amount || orderText(a.key, b.key)
  );
}
export function supplierRanking(
  rows: Row[],
  directory: Directory,
  basis = "documentado"
) {
  return tally(
    rows,
    (r) =>
      r.parties.supplierIds.length === 1 ? r.parties.supplierIds[0] : null,
    basis
  )
    .map((g) => ({ ...g, name: directory.names.get(g.key)! }))
    .sort(
      (a, b) =>
        b.amount - a.amount ||
        orderText(a.name, b.name) ||
        orderText(a.key, b.key)
    )
    .slice(0, 20);
}
export function buyerKind(r: Row) {
  return r.parties.types.length === 1
    ? r.parties.types[0]
    : "Adjudicação conjunta";
}
