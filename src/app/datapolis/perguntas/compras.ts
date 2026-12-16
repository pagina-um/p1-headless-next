import { createHash } from "node:crypto";
import { z } from "zod";
import type { Entry, Cell } from "./modelo";

const slug = "o-estado-compra";
const integer = z.number().refine(Number.isSafeInteger);
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const groups = z
  .array(z.object({ k: z.string().min(1), n: integer, v: integer }))
  .min(1);
const facts = z.object({
  n: integer,
  v: integer,
  changes: integer,
  missing: integer,
  cut: z.string().regex(/^20\d\d-\d\d-\d\d$/),
  version: hash,
  years: groups,
  methods: groups,
  regions: groups,
  manifest: z.object({
    schemaVersion: z.literal(1),
    slug: z.literal(slug),
    recordCount: integer,
    cents: integer,
    changes: integer,
    version: hash,
    sha256: hash,
    validationPassed: z.literal(true),
    dataCutoff: z.string(),
  }),
});
const blocks = z.array(z.tuple([hash, integer, integer])).min(1);
export function checkedPurchases(value: unknown, payload: Buffer) {
  const a = facts.parse(value),
    m = a.manifest;
  const digest = createHash("sha256").update(payload).digest("hex");
  if (
    m.sha256 !== digest ||
    m.version !== digest ||
    a.version !== digest ||
    a.n !== m.recordCount ||
    a.v !== m.cents ||
    a.changes !== m.changes ||
    a.cut !== m.dataCutoff ||
    a.n <= 0 ||
    a.missing < 0 ||
    a.missing > a.n
  )
    throw Error("Inconsistent BASE edition");
  const parts = blocks
    .parse(JSON.parse(payload.toString("utf8")))
    .map(([k, n, v]) => ({ k, n, v }));
  // The ingestion log includes corrective upserts. Only the three projections
  // of the current contracts are additive, not the historical file ledger.
  if (
    new Set(parts.map((p) => p.k)).size !== parts.length ||
    parts.some((p) => p.n <= 0)
  )
    throw Error("Invalid BASE block index");
  for (const group of [a.years, a.methods, a.regions]) {
    if (
      new Set(group.map((g) => g.k)).size !== group.length ||
      group.some((g) => g.n <= 0) ||
      group.reduce((t, g) => t + g.n, 0) !== a.n ||
      group.reduce((t, g) => t + BigInt(g.v), BigInt(0)) !== BigInt(a.v)
    )
      throw Error("Incomplete BASE breakdown");
  }
  if (a.years.some((g) => !/^20\d\d$/.test(g.k) || g.k > a.cut.slice(0, 4)))
    throw Error("Invalid publication year");
  return a;
}
const axes = [
  ["years", "Ano de publicação", "Contratos públicos por ano de publicação"],
  ["methods", "Procedimento", "Contratos públicos por procedimento"],
  [
    "regions",
    "Distrito principal",
    "Contratos públicos por distrito principal",
  ],
] as const;
export function purchases(
  read: (slug: string, path: string) => Promise<Buffer>,
  origin: (slug: string) => string
) {
  return axes.map(([axis, name, title]) => {
    const annual = axis === "years";
    const entry: Entry = {
      project: slug,
      id: "base-" + axis,
      kind: "table",
      title,
      live: "federado",
      columns: [
        [name, annual ? "date" : "text", ""],
        ["Contratos publicados", "number", "contratos"],
        ["Preço contratual conhecido", "number", "€"],
      ],
      terms:
        "O Estado Compra contratação pública contratos publicados IMPIC Portal BASE preço contratual " +
        name,
      allowed: annual
        ? ["listar", "somar", "maximo", "minimo", "comparar", "diferenca"]
        : ["listar", "somar", "maximo", "minimo"],
      additive: [1, 2],
    };
    return {
      entry,
      read: async () => {
        const [index, bytes] = await Promise.all([
          read(slug, "/data/index"),
          read(slug, "/dados/indice.json"),
        ]);
        const a = checkedPurchases(JSON.parse(index.toString("utf8")), bytes);
        const rows: Cell[][] = a[axis].map((g) => [g.k, g.n, g.v / 100]);
        return {
          rows,
          source: origin(slug) + "/data/index",
          note:
            "IMPIC · Portal BASE. Data de publicação, até " +
            a.cut +
            ". Cobertura parcial antes de 2012. Preço contratual, sem somar modificações. Contratos sem preço indicado em toda a edição: " +
            a.missing +
            ". Versão " +
            a.version.slice(0, 16) +
            ".",
        };
      },
    };
  });
}
