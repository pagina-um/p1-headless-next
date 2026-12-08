import type {
  AudienciasFilters,
  AudienciasMetrics,
  AudienciasPeriod,
  AudienciasRanking,
  AudienciasRow,
  AudienciasSeriesPoint,
} from "@/types/audiencias";

export const AUDIENCIAS_TIMEZONE = "Europe/Lisbon" as const;
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const localDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: AUDIENCIAS_TIMEZONE,
  year: "numeric", month: "2-digit", day: "2-digit",
});

export class AudienciasQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AudienciasQueryError";
    Object.setPrototypeOf(this, AudienciasQueryError.prototype);
  }
}

export function localDate(date: Date): string {
  const parts = localDateFormatter.formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function validCalendarDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function shiftCalendarDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Local midnight as a UTC instant, including the 23/25-hour DST days. */
export function lisbonMidnight(date: string): number {
  if (!validCalendarDate(date)) throw new AudienciasQueryError("Data inválida.");
  const wallTime = Date.parse(`${date}T00:00:00Z`);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: AUDIENCIAS_TIMEZONE,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  let instant = wallTime;
  for (let attempt = 0; attempt < 4; attempt++) {
    const parts = formatter.formatToParts(new Date(instant));
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    const represented = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
    const next = instant + wallTime - represented;
    if (next === instant) break;
    instant = next;
  }
  return instant;
}

export function getAudienciasDefaults(now = new Date()): AudienciasFilters {
  const today = localDate(now);
  return {
    from: shiftCalendarDate(today, -7), to: shiftCalendarDate(today, -1),
    granularity: "day", compare: true,
    country: "", device: "", referrer: "", path: "", pathMode: "exact",
    excludeInternal: true, limit: 100,
  };
}

export function parseAudienciasFilters(params: URLSearchParams, now = new Date()): AudienciasFilters {
  const defaults = getAudienciasDefaults(now);
  const from = params.get("from") || defaults.from;
  const to = params.get("to") || defaults.to;
  if (!validCalendarDate(from) || !validCalendarDate(to) || from > to) {
    throw new AudienciasQueryError("Escolha um intervalo de datas válido.");
  }
  if (to > localDate(now)) throw new AudienciasQueryError("A data final não pode ser futura.");
  const days = (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
  if (days > 366) throw new AudienciasQueryError("Consulte até 366 dias de cada vez.");
  const granularity = params.get("granularity") || defaults.granularity;
  if (granularity !== "day" && granularity !== "hour") throw new AudienciasQueryError("Agrupamento inválido.");
  if (granularity === "hour" && days > 7) throw new AudienciasQueryError("A evolução por hora permite até sete dias.");
  const country = (params.get("country") || "").toUpperCase();
  if (country && !/^[A-Z]{2}$/.test(country)) throw new AudienciasQueryError("País inválido.");
  const device = params.get("device") || "";
  if (device && !["mobile", "desktop", "tablet", "other"].includes(device)) throw new AudienciasQueryError("Dispositivo inválido.");
  const referrer = (params.get("referrer") || "").trim();
  if (referrer.length > 253 || (referrer && !/^[A-Za-z0-9.:-]+$/.test(referrer))) {
    throw new AudienciasQueryError("Origem inválida. Indique apenas o domínio.");
  }
  const path = (params.get("path") || "").trim();
  if (path.length > 1000 || (path && (!path.startsWith("/") || path.startsWith("//") || /[\u0000-\u0020?#]/.test(path)))) {
    throw new AudienciasQueryError("Caminho inválido. Use o caminho da página, sem domínio ou parâmetros.");
  }
  const pathMode = params.get("pathMode") || defaults.pathMode;
  if (pathMode !== "exact" && pathMode !== "prefix") throw new AudienciasQueryError("Modo de pesquisa inválido.");
  const limit = Number(params.get("limit") || defaults.limit);
  if (![25, 50, 100].includes(limit)) throw new AudienciasQueryError("O ranking permite 25, 50 ou 100 resultados.");
  const readBoolean = (name: string, fallback: boolean) => {
    const value = params.get(name);
    if (value === null) return fallback;
    if (value === "true") return true;
    if (value === "false") return false;
    throw new AudienciasQueryError("Opção de consulta inválida.");
  };
  return { from, to, granularity, country, device, referrer, path, pathMode, limit,
    compare: readBoolean("compare", true), excludeInternal: readBoolean("excludeInternal", true) };
}

export function queryPeriod(filters: Pick<AudienciasFilters, "from" | "to">, now = new Date()): AudienciasPeriod {
  const start = lisbonMidnight(filters.from);
  const nominalEnd = lisbonMidnight(shiftCalendarDate(filters.to, 1));
  // The source rounds aggregates to complete UTC hours. Never label a wider query as exact.
  const end = Math.min(nominalEnd, Math.floor(now.getTime() / HOUR_MS) * HOUR_MS);
  if (end <= start) {
    throw new AudienciasQueryError("Ainda não há uma hora completa para este período. Consulte um dia anterior ou aguarde a próxima hora.");
  }
  return { from: filters.from, to: filters.to, timezone: AUDIENCIAS_TIMEZONE,
    since: new Date(start).toISOString(), until: new Date(end - 1).toISOString(), partial: end < nominalEnd };
}

export function comparisonPeriod(period: AudienciasPeriod): AudienciasPeriod {
  const days = (Date.parse(period.to) - Date.parse(period.from)) / DAY_MS + 1;
  const from = shiftCalendarDate(period.from, -days);
  const to = shiftCalendarDate(period.from, -1);
  const start = lisbonMidnight(from);
  const nominalEnd = lisbonMidnight(period.from);
  // For a running interval, compare the same elapsed duration from the start.
  // Subtracting the hours remaining in today's local day would be wrong on DST days.
  const elapsed = Date.parse(period.until) + 1 - Date.parse(period.since);
  const end = period.partial ? Math.min(nominalEnd, start + elapsed) : nominalEnd;
  return { from, to, timezone: AUDIENCIAS_TIMEZONE,
    since: new Date(start).toISOString(),
    until: new Date(end - 1).toISOString(), partial: end < nominalEnd };
}

export function buildAudienciasFilter(filters: AudienciasFilters): string {
  const literal = (value: string) => `'${value.replace(/'/g, "''")}'`;
  const conditions = ["environment eq 'production'"];
  if (filters.country) conditions.push(`country eq ${literal(filters.country)}`);
  if (filters.device) conditions.push(`deviceType eq ${literal(filters.device)}`);
  if (filters.referrer) conditions.push(`referrerHostname eq ${literal(filters.referrer === "direct" ? "" : filters.referrer)}`);
  if (filters.path) conditions.push(filters.pathMode === "prefix"
    ? `startswith(requestPath, ${literal(filters.path)})`
    : `requestPath eq ${literal(filters.path)}`);
  if (filters.excludeInternal) {
    for (const prefix of ["/admin", "/audiencias", "/api/", "/_next/"]) {
      conditions.push(`not startswith(requestPath, ${literal(prefix)})`);
    }
  }
  const value = conditions.join(" and ");
  if (value.length > 2048) throw new AudienciasQueryError("O filtro é demasiado longo.");
  return value;
}

export type SourceRow = Record<string, unknown>;

export function sourceMetrics(value: unknown): AudienciasMetrics {
  if (!value || typeof value !== "object") throw new Error("Invalid analytics response");
  const row = value as SourceRow;
  const pageviews = row.pageviews;
  const visitors = row.visitors;
  if (typeof pageviews !== "number" || !Number.isSafeInteger(pageviews) || pageviews < 0 ||
    (visitors !== undefined && visitors !== null && (typeof visitors !== "number" || !Number.isSafeInteger(visitors) || visitors < 0))) {
    throw new Error("Invalid analytics metrics");
  }
  return { pageviews, visitors: typeof visitors === "number" ? visitors : null };
}

export function sourceRows(value: unknown): SourceRow[] {
  if (!Array.isArray(value) || value.some((row) => !row || typeof row !== "object" || Array.isArray(row))) {
    throw new Error("Invalid analytics rows");
  }
  return value as SourceRow[];
}

/** All aggregates must cover exactly the requested hours; upstream `until` is exclusive. */
export function validateAudienciasSourceBounds(value: unknown, selected: Pick<AudienciasPeriod, "since" | "until">): void {
  const body = value as { query?: { since?: unknown; until?: unknown } } | null;
  const time = (input: unknown) => typeof input === "string" || typeof input === "number" ? new Date(input).getTime() : NaN;
  const since = Date.parse(selected.since);
  const end = Date.parse(selected.until) + 1;
  if (!Number.isFinite(since) || !Number.isFinite(end) || end <= since || since % HOUR_MS !== 0 || end % HOUR_MS !== 0 ||
    time(body?.query?.since) !== since || time(body?.query?.until) !== end) {
    throw new Error("Analytics interval does not match the requested complete hours");
  }
}

/** A single filtered environment is an independent total, including its visitor metric. */
export function sourceEnvironmentMetrics(value: unknown): AudienciasMetrics {
  const rows = sourceRows(value);
  if (!rows.length) return { pageviews: 0, visitors: 0 };
  if (rows.length !== 1 || rows[0].environment !== "production" || isOthers(rows[0].groupId)) {
    throw new Error("Invalid analytics environment total");
  }
  const metrics = sourceMetrics(rows[0]);
  if (metrics.visitors === null) throw new Error("Missing analytics visitor total");
  return metrics;
}

export function isOthers(value: unknown): boolean {
  return typeof value === "string" && ["others", "__others__", "__other__"].includes(value.toLowerCase());
}

export function makeRanking(rows: SourceRow[], dimension: string, limit: number): AudienciasRanking {
  const result: AudienciasRow[] = [];
  let other: AudienciasMetrics | null = null;
  for (const row of rows) {
    const metrics = sourceMetrics(row);
    const key = row[dimension];
    if (isOthers(key) || isOthers(row.groupId)) {
      if (other) throw new Error("Ambiguous Others bucket");
      other = metrics;
    } else {
      if (key !== undefined && key !== null && typeof key !== "string") throw new Error("Invalid analytics dimension");
      const text = typeof key === "string" ? key : "";
      result.push({ ...metrics, key: text, label: text || (dimension === "referrerHostname" ? "Directo / origem não identificada" : "Não identificado") });
    }
  }
  if (result.length > limit) throw new Error("Analytics result exceeds its requested limit");
  result.sort((a, b) => b.pageviews - a.pageviews || a.key.localeCompare(b.key));
  return { rows: result, limit, other, truncated: other !== null,
    coveredPageviews: result.reduce((sum, row) => sum + row.pageviews, 0) };
}

/** Split into no more than 96 UTC hours; the upstream limit is 100 rows. */
export function hourlyChunks(period: AudienciasPeriod): Array<{ since: string; until: string }> {
  const result = [];
  const end = Date.parse(period.until);
  for (let start = Date.parse(period.since); start <= end; start += 96 * HOUR_MS) {
    result.push({ since: new Date(start).toISOString(), until: new Date(Math.min(end, start + 96 * HOUR_MS - 1)).toISOString() });
  }
  return result;
}

export function makeSeries(rows: SourceRow[], filters: AudienciasFilters, period: AudienciasPeriod): { points: AudienciasSeriesPoint[]; complete: boolean } {
  const hours = new Map<number, number>();
  let complete = true;
  for (const row of rows) {
    if (isOthers(row.timestamp) || isOthers(row.groupId)) { complete = false; continue; }
    const instant = typeof row.timestamp === "string" || typeof row.timestamp === "number" ? new Date(row.timestamp).getTime() : NaN;
    if (!Number.isFinite(instant)) throw new Error("Invalid analytics timestamp");
    if (instant < Date.parse(period.since) || instant > Date.parse(period.until)) { complete = false; continue; }
    if (hours.has(instant)) throw new Error("Duplicate analytics hour");
    hours.set(instant, sourceMetrics(row).pageviews);
  }
  const bins = new Map<string, number>();
  if (filters.granularity === "day") {
    const lastDay = localDate(new Date(period.until));
    for (let day = filters.from; day <= lastDay; day = shiftCalendarDate(day, 1)) bins.set(day, 0);
  } else {
    for (let hour = Date.parse(period.since); hour <= Date.parse(period.until); hour += HOUR_MS) bins.set(new Date(hour).toISOString(), 0);
  }
  for (const [instant, views] of Array.from(hours)) {
    const key = filters.granularity === "day" ? localDate(new Date(instant)) : new Date(instant).toISOString();
    bins.set(key, (bins.get(key) || 0) + views);
  }
  return { points: Array.from(bins).sort(([a], [b]) => a.localeCompare(b)).map(([date, pageviews]) => ({ date, pageviews, visitors: null })), complete };
}
