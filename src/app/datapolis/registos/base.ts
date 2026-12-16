import { z } from "zod";
import type { Cell, Datum } from "../perguntas/modelo";
import { purchaseData, SourceScope } from "../perguntas/federados";
import { contracts, contractSheet, fields, type Query } from "./tipos";
const parties = z.array(z.tuple([z.string(), z.string()]));
const item = z.object({
  id: z.number().int().positive(),
  pub: z.string(),
  sig: z.string(),
  amt: z.number().int().nullable(),
  proc: z.string(),
  title: z.string(),
  b: z.string(),
  s: z.string(),
  geo: z.string(),
  cpv: z.string(),
  method: z.string(),
  mods: z.number().int().nonnegative(),
});
const book = z.object({ rows: z.array(item), more: z.boolean() });
const path = "https://o-estado-compra.pav-1969.chatgpt.site";
const euro = (v: number | null) => (v == null ? null : v / 100);
function group(raw: string) {
  const people = parties.parse(JSON.parse(raw));
  return [
    people.map((a) => a[1]).join(" | ") || null,
    people
      .map((a) => a[0])
      .filter((id) => /^\d{9}$/.test(id))
      .join(" | ") || null,
  ];
}
export function readContracts(raw: unknown) {
  const d = book.parse(raw);
  if (d.rows.some((r, i) => i > 0 && r.id <= d.rows[i - 1].id))
    throw Error("Duplicate or unordered BASE contract");
  const rows: Cell[][] = d.rows.map((r) => [
    String(r.id),
    r.pub || null,
    r.sig || null,
    r.title,
    ...group(r.b),
    ...group(r.s),
    euro(r.amt),
    r.proc,
    r.method,
    r.geo || null,
    r.cpv || null,
    r.mods,
    "https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=" + r.id,
  ]);
  return { rows, more: d.more };
}

const dossier = item.extend({
  d: z.array(z.unknown()).min(20),
  history: z.array(z.object({ stamp: z.string() })),
});
const version = z.string().regex(/^[a-f0-9]{64}$/);
const edition = z.object({
  version,
  recordCount: z.number().int().positive(),
  dataCutoff: z.string(),
  validationPassed: z.literal(true),
});
const block = z.object({
  version,
  part: z.number().int().nonnegative(),
  parts: z.number().int().positive(),
  total: z.number().int().positive(),
  cut: z.string(),
  rows: z.array(dossier).max(6000),
  more: z.boolean(),
});
function append(row: Cell[], d: z.infer<typeof dossier>) {
  if (String(d.id) !== row[0]) throw Error("BASE detail mismatch");
  fields.forEach((_, i) => {
    const v = i === 20 ? d.history.map((r) => r.stamp) : d.d[i];
    row.push(
      v == null || v === ""
        ? null
        : i === 6 || i === 7
          ? euro(z.number().int().parse(v))
          : Array.isArray(v)
            ? v.length
              ? JSON.stringify(v)
              : null
            : String(v)
    );
  });
}
export function archive(raw: unknown, manifest: unknown, part: number) {
  const a = block.parse(raw),
    m = edition.parse(manifest);
  if (
    m.version !== a.version ||
    a.total !== m.recordCount ||
    a.cut !== m.dataCutoff ||
    a.part !== part ||
    part >= a.parts ||
    a.more !== part + 1 < a.parts
  )
    throw Error("BASE edition changed");
  const { rows, more } = readContracts(a);
  rows.forEach((r, i) => append(r, a.rows[i]));
  const data: Datum = {
    ...contractSheet,
    rows,
    source: path + "/data/registos?version=" + m.version + "&part=" + part,
    note:
      "Edição de " +
      a.cut +
      " · " +
      a.total.toLocaleString("pt-PT") +
      " contratos publicados no conjunto da edição. Cada linha aparece no bloco da sua última versão. Os consórcios podem ter mais de um NIPC.",
  };
  return { data, more, parts: a.parts };
}
export async function list(
  q: Query
): Promise<{ data: Datum; more: boolean; parts?: number }> {
  if (!q.native) {
    const m = edition.parse(await purchaseData("/datapolis-manifest.json"));
    return archive(
      await purchaseData(
        "/data/registos?version=" + m.version + "&part=" + q.part
      ),
      m,
      q.part
    );
  }
  const size = 1000,
    offset = q.part * size;
  if (offset > 5000000)
    throw new SourceScope("Limite de consulta da fonte. Seleccione um ano.");
  const params = new URLSearchParams({
    limit: String(size),
    offset: String(offset),
    sort: "id",
  });
  if (q.native) params.set("q", q.native);
  if (q.year) {
    params.set("from", q.year + "-01-01");
    params.set("to", q.year + "-12-31");
  }
  const url = "/data/list?" + params;
  const { rows, more } = readContracts(await purchaseData(url));
  if ((more && rows.length !== size) || rows.length > size)
    throw Error("Incomplete BASE page");
  const data: Datum = {
    ...contracts,
    rows,
    source: path + url,
    note: "Uma linha por contrato, por ordem de identificador. Os NIPC publicados são tratados individualmente. As fichas e as alterações podem ser consultadas pelo número do contrato.",
  };
  if (/^\d{1,8}$/.test(q.native) && rows.length === 1) {
    const detail = "/data/item?id=" + rows[0][0];

    const d = dossier.parse(await purchaseData(detail));
    data.source = path + detail;
    data.columns = contractSheet.columns;
    append(rows[0], d);
  }
  return { data, more };
}
