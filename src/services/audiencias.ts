import { createHash } from "node:crypto";
import type { AudienciasError, AudienciasFilters, AudienciasReport, AudienciasPeriod } from "@/types/audiencias";
import {
  AudienciasQueryError, buildAudienciasFilter, comparisonPeriod, hourlyChunks, makeRanking,
  makeSeries, queryPeriod, sourceEnvironmentMetrics, sourceMetrics, sourceRows, validCalendarDate,
  validateAudienciasSourceBounds,
} from "./audiencias-query";
import { enrichAudienciasPages } from "./audiencias-metadata";

const CACHE_MS = 5 * 60_000;
const SNAPSHOT_TTL_SECONDS = 30 * 24 * 60 * 60;
const memoryCache = new Map<string, { expiresAt: number; report: AudienciasReport }>();
const inFlight = new Map<string, Promise<AudienciasReport>>();
let rateWindow = { start: 0, requests: 0 };

export class AudienciasSourceError extends Error {
  constructor(public readonly code: AudienciasError["code"], message: string, public readonly status = 502) {
    super(message);
    this.name = "AudienciasSourceError";
    Object.setPrototypeOf(this, AudienciasSourceError.prototype);
  }
}

export function audienciasDataStart(): string | null {
  const configured = process.env.VERCEL_ANALYTICS_DATA_START || "";
  return validCalendarDate(configured) ? configured : null;
}

function connection() {
  const token = process.env.VERCEL_ANALYTICS_TOKEN;
  if (!token) throw new AudienciasSourceError("NOT_CONFIGURED", "A ligação privada aos dados de audiência ainda não está configurada.", 503);
  return {
    token,
    projectId: process.env.VERCEL_ANALYTICS_PROJECT_ID || "p1-headless-next",
    teamId: process.env.VERCEL_ANALYTICS_TEAM_ID || "team_gH7qlXOtULvLjrvL0lcVFu4K",
  };
}

async function redisCommand(command: unknown[]): Promise<unknown> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  try {
    const response = await fetch(url, {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500),
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(command),
    });
    if (!response.ok) return null;
    const body = await response.json();
    return body?.result ?? null;
  } catch { return null; }
}

async function getSnapshot(key: string): Promise<AudienciasReport | null> {
  const value = await redisCommand(["GET", key]);
  if (typeof value !== "string") return null;
  try {
    const report = JSON.parse(value) as AudienciasReport;
    if (report.ok !== true || report.source?.provider !== "Vercel Web Analytics" ||
      !Array.isArray(report.pages?.rows) || !Array.isArray(report.series) ||
      !Number.isFinite(Date.parse(report.source?.fetchedAt))) return null;
    sourceMetrics(report.totals);
    return report;
  } catch { return null; }
}

async function putSnapshot(key: string, report: AudienciasReport): Promise<boolean> {
  const stored = { ...report, source: { ...report.source, snapshotStored: true } };
  const result = await redisCommand(["SET", key, JSON.stringify(stored), "EX", SNAPSHOT_TTL_SECONDS]);
  return result === "OK";
}

function cachedCopy(report: AudienciasReport, cache: "memory" | "redis"): AudienciasReport {
  return { ...report, source: { ...report.source, cache } };
}

async function mapBounded<T>(tasks: Array<() => Promise<T>>, concurrency: number, controller: AbortController): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let cursor = 0;
  let failure: unknown;
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, async () => {
    while (!failure && cursor < tasks.length) {
      const index = cursor++;
      try { results[index] = await tasks[index](); }
      catch (error) { if (!failure) failure = error; controller.abort(); }
    }
  }));
  if (failure) throw failure;
  return results;
}

async function retrieve(filters: AudienciasFilters, now: Date): Promise<AudienciasReport> {
  const { token, projectId, teamId } = connection();
  const period = queryPeriod(filters, now);
  const previous = filters.compare ? comparisonPeriod(period) : null;
  const filter = buildAudienciasFilter(filters);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35_000);

  const request = async (selected: Pick<AudienciasPeriod, "since" | "until">, dimension: string, limit = 100): Promise<unknown> => {
    const url = new URL("https://api.vercel.com/v1/query/web-analytics/visits/aggregate");
    url.searchParams.set("projectId", projectId);
    url.searchParams.set("teamId", teamId);
    url.searchParams.set("since", selected.since);
    url.searchParams.set("until", selected.until);
    url.searchParams.set("filter", filter);
    url.searchParams.append("by", dimension);
    url.searchParams.set("limit", String(limit));
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
        cache: "no-store", redirect: "error", signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) throw new AudienciasSourceError("SOURCE_UNAVAILABLE", "A fonte demorou demasiado a responder. Experimente um intervalo mais curto ou tente novamente.", 504);
      throw error;
    }
    if (response.status === 401 || response.status === 403) {
      throw new AudienciasSourceError("SOURCE_UNAVAILABLE", "A ligação não tem acesso aos dados deste projecto. A configuração privada precisa de ser revista.", 503);
    }
    if (response.status === 429) throw new AudienciasSourceError("RATE_LIMITED", "A fonte atingiu o limite temporário de consultas. Tente de novo dentro de alguns minutos.", 429);
    if (!response.ok) throw new AudienciasSourceError("SOURCE_UNAVAILABLE", "Não foi possível consultar os dados de audiência. Tente novamente mais tarde.");
    const body = await response.json();
    if (!body || typeof body !== "object" || !("data" in body)) throw new Error("Invalid analytics response");
    validateAudienciasSourceBounds(body, selected);
    return body.data;
  };

  const tasks: Array<() => Promise<unknown>> = [
    () => request(period, "environment"),
    () => previous ? request(previous, "environment") : Promise.resolve(null),
    () => request(period, "requestPath", filters.limit),
    () => request(period, "referrerHostname"),
    () => request(period, "country"),
    () => request(period, "deviceType"),
    ...hourlyChunks(period).map((chunk) => () => request(chunk, "hour")),
  ];
  let values: unknown[];
  try { values = await mapBounded(tasks, 4, controller); }
  finally { clearTimeout(timeout); }

  const totals = sourceEnvironmentMetrics(values[0]);
  const previousTotals = previous ? sourceEnvironmentMetrics(values[1]) : null;
  const pageRanking = makeRanking(sourceRows(values[2]), "requestPath", filters.limit);
  const referrers = makeRanking(sourceRows(values[3]), "referrerHostname", 100);
  const countries = makeRanking(sourceRows(values[4]), "country", 100);
  const devices = makeRanking(sourceRows(values[5]), "deviceType", 100);
  const allHours = values.slice(6).flatMap(sourceRows);
  const series = makeSeries(allHours, filters, period);
  const enrichedPages = await enrichAudienciasPages(pageRanking.rows);
  const dataStart = audienciasDataStart();
  const warnings: string[] = [];

  if (dataStart && filters.from < dataStart) warnings.push(`A recolha indicada começa em ${dataStart}. O período anterior não representa ausência de audiência.`);
  if (dataStart && previous && previous.from < dataStart) warnings.push(`A comparação abrange datas anteriores ao início indicado da recolha (${dataStart}) e não deve ser interpretada como crescimento integral.`);
  if (period.partial) warnings.push("O período termina na última hora completa. A hora em curso não está incluída. A comparação usa a mesma duração consultada, limitada ao intervalo anterior.");
  if (pageRanking.truncated) warnings.push(`O ranking identifica até ${filters.limit} páginas. As restantes constam do grupo «Outros» e não têm metadados individuais nesta consulta.`);
  const missingMetadata = enrichedPages.filter((row) => row.metadataSource === "unavailable").length;
  if (missingMetadata) warnings.push(`Não foi possível identificar os metadados de ${missingMetadata} páginas. Os caminhos e as visualizações permanecem visíveis.`);
  const seriesViews = series.points.reduce((sum, point) => sum + point.pageviews, 0);
  if (seriesViews !== totals.pageviews) {
    series.complete = false;
    warnings.push("A soma da evolução por hora não coincide com o total devolvido pela fonte. O total foi conservado e a evolução deve ser tratada como incompleta.");
  }
  if (!series.complete && seriesViews === totals.pageviews) warnings.push("A fonte devolveu uma evolução com limites ou intervalos incompletos.");
  for (const [label, ranking] of [["páginas", pageRanking], ["origens", referrers], ["países", countries], ["dispositivos", devices]] as const) {
    if (ranking.coveredPageviews + (ranking.other?.pageviews || 0) !== totals.pageviews) {
      ranking.truncated = true;
      warnings.push(`A distribuição por ${label} não reconcilia com o total da fonte. Pode estar incompleta ou ter critérios distintos.`);
    }
  }
  return {
    ok: true, filters, period, totals,
    comparison: previous && previousTotals ? { period: previous, totals: previousTotals } : null,
    series: series.points, pages: { ...pageRanking, rows: enrichedPages }, referrers, countries, devices,
    coverage: { dataStart, requestedBeforeDataStart: !!dataStart && filters.from < dataStart,
      seriesComplete: series.complete, metadataResolved: enrichedPages.length - missingMetadata, metadataRequested: enrichedPages.length },
    source: { provider: "Vercel Web Analytics", fetchedAt: now.toISOString(), cache: "live", snapshotStored: false,
      dashboardUrl: "https://vercel.com/p1-23a0a1ca/p1-headless-next/analytics" },
    warnings,
  };
}

export async function getAudienciasReport(filters: AudienciasFilters, now = new Date()): Promise<AudienciasReport> {
  const { projectId, teamId } = connection();
  const period = queryPeriod(filters, now);
  const digest = createHash("sha256").update(JSON.stringify({ filters, projectId, teamId, dataStart: audienciasDataStart(), since: period.since, until: period.until })).digest("hex");
  // New totals and time semantics must not reuse snapshots produced with the old count endpoint.
  const key = `audiencias:v2:consulta:${digest}`;
  const cached = memoryCache.get(key);
  if (cached && cached.expiresAt > now.getTime()) return cachedCopy(cached.report, "memory");
  const running = inFlight.get(key);
  if (running) return running;

  const work = (async () => {
    const snapshot = await getSnapshot(key);
    if (snapshot && now.getTime() - Date.parse(snapshot.source.fetchedAt) < CACHE_MS) return cachedCopy(snapshot, "redis");
    if (Date.now() - rateWindow.start > 60_000) rateWindow = { start: Date.now(), requests: 0 };
    if (rateWindow.requests >= 6) throw new AudienciasSourceError("RATE_LIMITED", "Foram efectuadas várias consultas novas. Aguarde um minuto antes de alterar novamente os filtros.", 429);
    rateWindow.requests++;
    try {
      const report = await retrieve(filters, now);
      report.source.snapshotStored = await putSnapshot(key, report);
      if (memoryCache.size >= 64) memoryCache.delete(memoryCache.keys().next().value as string);
      memoryCache.set(key, { expiresAt: now.getTime() + CACHE_MS, report });
      return report;
    } catch (error) {
      // Old snapshots are useful for diagnosis, but are never silently substituted for a live result.
      if (error instanceof AudienciasSourceError || error instanceof AudienciasQueryError) throw error;
      throw new AudienciasSourceError("SOURCE_UNAVAILABLE", "Não foi possível obter uma resposta válida da fonte. Tente novamente mais tarde.");
    }
  })();
  inFlight.set(key, work);
  try { return await work; }
  finally { inFlight.delete(key); }
}
