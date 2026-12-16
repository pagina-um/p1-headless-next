import { createHash } from "node:crypto";
import { z } from "zod";
import { getCatalogue } from "../perguntas/dados";
import { SourceScope, withinBatch } from "../perguntas/federados";
import type { Catalogue, Entry } from "../perguntas/modelo";
import { check, collect, combine } from "./motor";
import {
  contracts,
  type Batch,
  type Scan,
  type Query,
  type Hit,
} from "./tipos";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const counter = z.number().int().min(0).max(1000000000);
const selector = z.object({
  project: z.string().min(1).max(110),
  id: z.string().min(1).max(140),
  year: z
    .string()
    .regex(/^(?:\d{4})?$/)
    .default(""),
  native: z.string().trim().max(160).default(""),
  part: counter.default(0),
  keys: z.array(counter).max(3).default([]),
  filters: z
    .array(
      z.object({
        column: z.number().int().min(-1).max(500),
        mode: z.enum(["empty", "filled", "contains", "min", "max", "equal"]),
        value: z.string().trim().max(200).default(""),
      })
    )
    .max(5)
    .default([]),
});
const schema = z.union([
  z.object({
    scan: z.object({
      project: z.string().max(110),
      value: z.string().trim().min(1).max(160),
      index: counter,
      part: counter,
      version: z.string().max(64),
    }),
  }),
  z.object({
    left: selector,
    right: selector.optional(),
    digest: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    page: counter.default(0),
  }),
]);
const send = (d: unknown, status = 200) =>
  Response.json(d, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
const reason = (e: unknown) =>
  e instanceof SourceScope
    ? e.message
    : "A fonte ou a edição não pôde ser validada. Repita a consulta.";
function group(e: Entry) {
  if (!e.live) return "0";
  if (/^stat-\d\d-/.test(e.id)) return "1" + e.id.slice(0, 7);
  if (e.id.startsWith("bp-")) return "2";
  return "3";
}
let cached: Promise<Catalogue> | undefined,
  until = 0;
function catalogue() {
  if (!cached || Date.now() > until) {
    until = Date.now() + 120000;
    cached = getCatalogue()
      .then((c) => ({
        ...c,
        entries: [
          ...(c.projects.some((p) => p.slug === contracts.project)
            ? [contracts]
            : []),
          ...c.entries,
        ],
      }))
      .catch((e) => {
        cached = undefined;
        throw e;
      });
  }
  return cached;
}
async function scan(c: Catalogue, s: Scan): Promise<Batch> {
  const entries = c.entries
    .filter((e) => !s.project || e.project === s.project)
    .sort(
      (a, b) =>
        group(a).localeCompare(group(b)) ||
        a.project.localeCompare(b.project) ||
        a.id.localeCompare(b.id)
    );
  const version = createHash("sha256")
    .update(JSON.stringify([c.edition, entries.map((e) => [e.project, e.id])]))
    .digest("hex");
  check(
    !s.version || s.version === version,
    "O catálogo mudou. Inicie nova pesquisa."
  );
  let { index, part } = s,
    read = 0;
  check(index < entries.length, "Base ou posição inexistente.");
  const hits: Hit[] = [],
    start = Date.now(),
    g = group(entries[index]);
  const limit = g === "0" ? 400 : g.startsWith("1") ? 160 : g === "2" ? 40 : 1;
  for (
    let i = 0;
    i < limit && index < entries.length && Date.now() - start < 18000;
    i++
  ) {
    const e = entries[index];
    if (group(e) !== g) break;
    const hit = {
      project: e.project,
      id: e.id,
      title: e.title,
      part,
      count: 0,
      scope: "",
    };
    const q: Query = {
      project: e.project,
      id: e.id,
      keys: [],
      filters: [{ column: -1, value: s.value, mode: "contains" }],
      native: "",
      year: "",
      part,
    };
    try {
      const d = await collect(c, e, q);
      read += d.info.read;
      if (d.rows.length)
        hits.push({
          ...hit,
          count: d.rows.length,
          scope: d.info.scope,
          example: d.rows[0].join(" · ").slice(0, 165),
        });
      if (d.info.more) {
        part++;
        break;
      }
    } catch (error) {
      hits.push({ ...hit, issue: reason(error) });
    }
    index++;
    part = 0;
    if (hits.length >= 30 || read >= 150000) break;
  }
  return {
    next: index < entries.length ? { ...s, index, part, version } : null,
    size: entries.length,
    hits,
    read,
    done: index,
  };
}
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return send({}, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return send({}, 415);
  const raw = await request.text();
  const parsed =
    raw.length <= 10000 &&
    schema.safeParse(
      (() => {
        try {
          return JSON.parse(raw);
        } catch {
          return null;
        }
      })()
    );
  if (!parsed || !parsed.success)
    return send({ error: "Verifique os campos e os filtros." }, 400);
  try {
    const c = await catalogue(),
      q = parsed.data;
    if ("scan" in q) return send(await withinBatch(() => scan(c, q.scan)));
    const read = (s: Query) => {
      const e = c.entries.find((t) => t.project === s.project && t.id === s.id);
      check(e, "O quadro não consta da edição disponível.");
      return collect(c, e, s);
    };
    check(!q.page || q.digest, "Recomece a consulta antes de mudar de página.");
    const left = await read(q.left),
      right = q.right ? await read(q.right) : undefined;
    return send(combine(left, right, q.page, c, q.digest));
  } catch (e) {
    return send({ error: reason(e) }, e instanceof SourceScope ? 422 : 503);
  }
}
