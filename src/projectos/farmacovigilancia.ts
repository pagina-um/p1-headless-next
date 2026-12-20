export const pharmacovigilanceSlug = "observatorio-de-farmacovigilancia";
export const pharmacovigilanceSite = "https://observatorio-farmacovigilancia.pav-1969.chatgpt.site";
export const medicineDirectoryPath = "/data/catalogo.json";
export const reportSeriesPath = "/data/panorama.json";

export type MedicineDirectory = {
  meta: { counts: { product: number; substance: number } };
  rows: [string, string, string, ...unknown[]][];
};

export function directoryRows(data: MedicineDirectory): [string, string, string, string][] {
  const ids = new Set<string>();
  let medicines = 0;
  const rows = data.rows.map(([id, original, translated]): [string, string, string, string] => {
    if (typeof id !== "string" || !/^[ps]\d+$/.test(id) || ids.has(id) ||
        typeof original !== "string" || !original.trim() || typeof translated !== "string")
      throw Error("Invalid EudraVigilance directory entry");
    ids.add(id);
    const product = id.startsWith("p");
    if (product) medicines++;
    return [translated || original, product ? "Medicamento" : "Substância activa", original, pharmacovigilanceSite + "/#ficha/" + id];
  });
  const { product, substance } = data.meta.counts;
  if (!rows.length || medicines !== product || rows.length - medicines !== substance)
    throw Error("Incomplete EudraVigilance directory");
  return rows;
}

export type InfarmedSeries = {
  portugal: { annual: { year: number; reports: number; sourceUrl: string }[] };
};

export function infarmedRows(data: InfarmedSeries): [string, number, string][] {
  const years = new Set<number>();
  if (!data.portugal.annual.length) throw Error("Empty Infarmed series");
  return data.portugal.annual.map(({ year, reports, sourceUrl }) => {
    if (!Number.isInteger(year) || year < 1900 || year > 9999 || years.has(year) ||
        !Number.isSafeInteger(reports) || reports < 0 || !/^https:\/\/(?:www\.)?infarmed\.pt\//i.test(sourceUrl))
      throw Error("Invalid Infarmed annual series");
    years.add(year);
    return [String(year), reports, sourceUrl];
  });
}
