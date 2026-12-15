// Read-only adapters for complete, already public datasets.
// The catalogue is a routing index; it is not evidence that a source lacks data.
import type { Catalogue, Datum, Entry, Plan } from "./modelo";

const source = "https://observatorio-mortalidade-sico.pav-1969.chatgpt.site/api/edicao";
// Extend this catalogue only with known, documented public source contracts.
const publicTables: Record<string, { kind: NonNullable<Entry["live"]>; source: string }> = {
  "pareceres-cada/pareceres": { kind: "cada", source: "https://pagina-um-pareceres-cada.pav-1969.chatgpt.site/indice.json" },
  "deliberacoes-erc/decisoes": { kind: "erc", source: "https://arquivo-deliberacoes-erc.pav-1969.chatgpt.site/dados/indice.json" },
  "patrimonio-publico-doado/cedencias": { kind: "patrimonio", source: "https://patrimonio-publico-doado.pav-1969.chatgpt.site/data/arquivo.json" },
  "atlas-associacoes-ambiente/contas-integrais": { kind: "associacoes", source: "https://atlas-associacoes-ambiente.pav-1969.chatgpt.site/data.json" },
};
const associationAccounts: Entry = {
  project: "atlas-associacoes-ambiente",
  id: "contas-integrais",
  kind: "table",
  title: "Indicadores das contas das associações de ambiente",
  columns: [["Associação", "text", ""], ["Ano", "date", ""], ["Indicador", "text", ""], ["Valor", "number", "€"], ["Sigla","text",""]],
  terms: "Forum Ambiente receitas gastos despesas pessoal contas subvenções resultados associações",
  live: "associacoes",
};
const mortality: Entry = {
  project: "atlas-da-mortalidade",
  id: "obitos-diarios-portugal",
  kind: "series",
  title: "Óbitos diários em Portugal",
  unit: "óbitos",
  terms: "mortes mortalidade dia diário número de óbitos falecimentos todas as idades Portugal todas as causas",
  live: "mortalidade",
};

export function withLiveEntries(c: Catalogue): Catalogue {
  const previous = c.entries.find(
    (e) => e.project === mortality.project && e.title === mortality.title
  );
  return {
    ...c,
    entries: [
      ...c.entries.filter((e) => e !== previous).map((e): Entry => {
        if (e.project === "natal-em-contas" && e.id === "contratos") return { ...e, live: "natal", columns: [...(e.columns ?? []), ["Tipo de registo", "text", ""]] };
        if (e.project === "casos-de-politica" && e.id === "processos") return { ...e, live: "casos", columns: [...(e.columns ?? []), ["Tipo de ficha", "text", ""]] };
        const direct = publicTables[e.project + "/" + e.id];
        return direct ? { ...e, live: direct.kind } : e;
      }),
      ...(c.projects.some((p) => p.slug === mortality.project) ? [{ ...mortality, id: previous?.id ?? mortality.id }] : []),
      ...(c.projects.some((p) => p.slug === associationAccounts.project) && !c.entries.some((e) => e.project === associationAccounts.project && e.id === associationAccounts.id) ? [associationAccounts] : []),
    ],
  };
}

function isoDay(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function decodeMortality(input: unknown): [string, number][] {
  const d = (input as { daily?: { dates?: unknown[]; series?: { id: string; values: unknown[] }[] } })?.daily;
  if (!Array.isArray(d?.dates) || !Array.isArray(d.series)) throw Error("Invalid mortality edition");
  const national = d.series.filter((s) => s.id === "pt");
  if (national.length !== 1 || !Array.isArray(national[0].values) ||
      national[0].values.length !== d.dates.length || !d.dates.length)
    throw Error("Invalid national mortality series");
  const result: [string, number][] = [];
  let previous = "";
  for (let i = 0; i < d.dates.length; i++) {
    const day = d.dates[i], n = national[0].values[i];
    if (!isoDay(day) || day <= previous) throw Error("Invalid or repeated daily period");
    previous = day;
    if (n === null) continue;
    if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 0)
      throw Error("Invalid mortality count");
    result.push([day, n]);
  }
  if (!result.length) throw Error("Empty mortality series");
  return result;
}

async function readPublic(url: string): Promise<unknown> {
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(12000) });
  if (!response.ok || !response.body) throw Error("Public source unavailable");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 32000000) {
      await reader.cancel();
      throw Error("Public edition too large");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
function textCell(v: unknown) {
  return typeof v === "string" ? v : null;
}
function joined(v: unknown) {
  return Array.isArray(v) ? v.filter((x) => typeof x === "string").join(" · ") : textCell(v);
}
function finiteCell(v: unknown) {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}
export function decodePublicRows(kind: Entry["live"], data: unknown): Datum["rows"] {
  if (kind === "cada") {
    if (!Array.isArray(data) || !data.length || !data.every((r) => Array.isArray(r) && r.length >= 9))
      throw Error("Invalid CADA edition");
    return data.map((r) => [textCell(r[0]), textCell(r[1]), textCell(r[2]), joined(r[5]), joined(r[6]), joined(r[8])]);
  }
  if (kind === "erc") {
    if (!Array.isArray(data) || !data.length || !data.every((r) => typeof r?.titulo === "string" && typeof r.data === "string"))
      throw Error("Invalid ERC edition");
    return data.map((r) => [r.titulo, r.data, textCell(r.ref), joined(r.ocs), joined(r.topico), joined(r.sentido)]);
  }
  if (kind === "patrimonio") {
    const records = (data as { records?: Record<string, unknown>[] })?.records;
    if (!Array.isArray(records) || !records.length || !records.every((r) => r && /^\d{4}$/.test(String(r.year))))
      throw Error("Invalid public property edition");
    return records.map((r) => [textCell(r.recipient), String(r.year), textCell(r.donor), textCell(r.purpose), typeof r.cents === "number" && Number.isFinite(r.cents) ? r.cents / 100 : null]);
  }
  if (kind === "associacoes") {
    const orgs = (data as { orgs?: { name: string; short?: string; metrics?: { metricLabel: string; year: number; value: number }[] }[] })?.orgs;
    if (!Array.isArray(orgs) || !orgs.length || !orgs.every((o) => typeof o.name === "string"))
      throw Error("Invalid association edition");
    const rows: Datum["rows"] = [];
    for (const o of orgs) {
      for (const m of o.metrics ?? []) {
        if (typeof m.metricLabel !== "string" || !/^\d{4}$/.test(String(m.year)))
          throw Error("Invalid association indicator");
        rows.push([o.name, String(m.year), m.metricLabel, finiteCell(m.value),o.short||null]);
      }
    }
    if (!rows.length) throw Error("Empty association accounts");
    return rows;
  }
  throw Error("Unknown public table");
}
export async function readLiveDatum(entry: Entry): Promise<Datum> {
  const direct = publicTables[entry.project + "/" + entry.id];
  if (direct && direct.kind === entry.live) {
    return {
      ...entry,
      rows: decodePublicRows(entry.live, await readPublic(direct.source)),
      source: direct.source,
      note: entry.live === "associacoes"
        ? "Indicadores financeiros por associação, exercício e medida. Não somar indicadores diferentes nem tratar dados ausentes como zero."
        : "Registos da edição pública consultada directamente. A tabela é consultada de novo quando aberta e pode reflectir correcções posteriores.",
    };
  }
  if (entry.live === "natal" && entry.project === "natal-em-contas" && entry.id === "contratos") {
    const { records } = await import("../../projectos/natal-em-contas/archive");
    return { ...entry, rows: records.map((r) => [r.subject, r.published || null, r.buyer, r.supplier, r.places.join(" · "), r.category, r.amount == null ? null : r.amount / 100, r.seasonAmount == null ? null : r.seasonAmount / 100, "https://paginaum.pt/projectos/natal-em-contas/contratos/" + encodeURIComponent(r.routeKey), r.group === "indexado" ? "Contrato indexado" : r.group === "pista" ? "Pista em apuramento" : null]), source: "https://paginaum.pt/projectos/natal-em-contas", note: "Arquivo integral publicado de Natal em Contas, incluindo registos em apuramento. O preço contratual pode abranger várias épocas; a parcela da quadra só tem valor quando está documentada." };
  }
  if (entry.live === "casos" && entry.project === "casos-de-politica" && entry.id === "processos") {
    const { records, cases } = await import("../../projecto/casos-de-politica/_lib/data");
    const casesOnly = new Set(cases.map(r => r.id));
    if (new Set(records.map(r => r.id)).size !== records.length) throw Error("Duplicate political archive identifier");
    return { ...entry, rows: records.map((r) => [r.title, r.date || String(r.year || ""), r.court, r.phase, r.status, r.summary, "https://paginaum.pt/projecto/casos-de-politica/casos/" + encodeURIComponent(r.id), casesOnly.has(r.id) ? "Caso" : "Ficha documental"]), source: "https://paginaum.pt/projecto/casos-de-politica", note: "O arquivo distingue os casos das fichas documentais. A situação processual corresponde à informação documentada no arquivo." };
  }
  if (entry.live !== "mortalidade" || entry.project !== mortality.project)
    throw Error("Unknown live adapter");
  const rows = decodeMortality(await readPublic(source));
  return {
    id: entry.id,
    kind: "series",
    title: entry.title,
    unit: entry.unit,
    rows,
    source,
    note: "SICO · óbitos diários em Portugal, todas as causas e idades. Consulta directa da série integral da edição pública do Atlas da Mortalidade. Os dias sem valor publicado não são tratados como zero. A tabela é consultada de novo quando aberta e pode reflectir correcções posteriores.",
    live: "mortalidade",
  };
}

function bounds(period: string, end: boolean): string | undefined {
  if (isoDay(period)) return period;
  if (/^\d{4}$/.test(period)) return period + (end ? "-12-31" : "-01-01");
  if (!/^\d{4}-\d{2}$/.test(period) || !isoDay(period + "-01")) return;
  if (!end) return period + "-01";
  const d = new Date(period + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

// Never identify a maximum for a whole requested year from only a fragment.
export function completeDailyPeriod(rows: [string, number][], from: string, to: string) {
  if (!rows.length) return false;
  const a = from ? bounds(from, false) : rows[0][0];
  const b = to ? bounds(to, true) : rows[rows.length - 1][0];
  if (!a || !b || !isoDay(a) || !isoDay(b) || a > b) return false;
  const days = (Date.parse(b) - Date.parse(a)) / 86400000 + 1;
  return rows[0][0] === a && rows[rows.length - 1][0] === b && rows.length === days &&
    rows.every(([day], i) => Date.parse(day) === Date.parse(a) + i * 86400000);
}

// Bypass the language model for unambiguous national daily mortality questions.
// Reject extra words rather than silently dropping a requested age, cause or geography.
export function dailyMortalityPlan(c: Catalogue, q: string, from: string, to: string): Plan | undefined {
  if (!/\b(dia|dias|diaria|diario|diarias|diarios)\b/.test(q) ||
      !/\b(mortes|obitos|morreram|morreu|faleceram|falecimentos|mortalidade)\b/.test(q) ||
      !/\b(mais|maior|maximo|menos|menor|minimo)\b/.test(q)) return;
  const allowed = /^(?:\d{4}|\d{1,2}|a|as|o|os|ao|em|no|na|de|da|do|das|dos|por|para|com|entre|e|ate|desde|qual|quais|que|foi|foram|quando|se|registou|registaram|registados|registadas|ocorreram|ocorreu|houve|dia|dias|diaria|diario|diarias|diarios|mais|maior|maximo|menos|menor|minimo|numero|total|mortes|obitos|morreram|morreu|faleceram|falecimentos|mortalidade|portugal|portugues|portuguesa|pessoas|todas|todos|idades|causas|ano|anos|mes|meses|nacional)$/;
  if (!q.split(" ").every((word) => allowed.test(word))) return;
  // Numeric ages and other quantities must not be interpreted as dates.
  const dateWords = new Set([from, to].filter(Boolean).flatMap((t) => t.split("-")));
  if (q.split(" ").some((word) => /^\d+$/.test(word) && !dateWords.has(word))) return;
  if (/\b(?:com|de|aos) \d{1,3} anos\b/.test(q)) return;
  if (/\b(mais|maior|maximo)\b/.test(q) && /\b(menos|menor|minimo)\b/.test(q)) return;
  if (/\b(mes|meses)\b/.test(q) && !/\d{4}-\d{2}/.test(from)) return;
  const e = c.entries.find((x) => x.live === "mortalidade");
  if (!e) return;
  return {
    project: e.project, id: e.id, other: "", otherProject: "",
    op: /\b(menos|menor|minimo)\b/.test(q) ? "minimo" : "maximo",
    column: -1, from, to, filters: [],
  };
}
