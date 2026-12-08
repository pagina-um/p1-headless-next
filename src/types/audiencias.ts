export type AudienciasGranularity = "day" | "hour";

/** Dates are inclusive calendar dates in Europe/Lisbon. Empty strings disable filters. */
export interface AudienciasFilters {
  from: string;
  to: string;
  granularity: AudienciasGranularity;
  compare: boolean;
  country: string;
  device: string;
  referrer: string;
  path: string;
  pathMode: "exact" | "prefix";
  excludeInternal: boolean;
  limit: number;
}

export interface AudienciasMetrics {
  pageviews: number;
  /** Source-provided estimate for this exact segment. Never sum across rows or periods. */
  visitors: number | null;
}

export interface AudienciasPeriod {
  from: string;
  to: string;
  timezone: "Europe/Lisbon";
  since: string;
  /** Inclusive UTC instant actually queried; running periods end at the last complete hour. */
  until: string;
  partial: boolean;
}

export interface AudienciasSeriesPoint {
  /** Local YYYY-MM-DD for daily data, ISO UTC instant for an hourly data point. */
  date: string;
  pageviews: number;
  /** Deliberately unavailable: daily totals cannot be derived by adding hourly visitors. */
  visitors: null;
}

export interface AudienciasRow extends AudienciasMetrics {
  key: string;
  label: string;
}

export interface AudienciasPageRow extends AudienciasRow {
  path: string;
  title: string;
  type: "article" | "project" | "page" | "unknown";
  author: string | null;
  categories: string[];
  publishedAt: string | null;
  metadataSource: "wordpress" | "repository" | "route" | "unavailable";
}

export interface AudienciasRanking<T extends AudienciasRow = AudienciasRow> {
  rows: T[];
  limit: number;
  truncated: boolean;
  /** The source's Others bucket, never silently dropped. */
  other: AudienciasMetrics | null;
  coveredPageviews: number;
}

export interface AudienciasReport {
  ok: true;
  filters: AudienciasFilters;
  period: AudienciasPeriod;
  totals: AudienciasMetrics;
  comparison: { period: AudienciasPeriod; totals: AudienciasMetrics } | null;
  series: AudienciasSeriesPoint[];
  pages: AudienciasRanking<AudienciasPageRow>;
  referrers: AudienciasRanking;
  countries: AudienciasRanking;
  devices: AudienciasRanking;
  coverage: {
    dataStart: string | null;
    requestedBeforeDataStart: boolean;
    seriesComplete: boolean;
    metadataResolved: number;
    metadataRequested: number;
  };
  source: {
    provider: "Vercel Web Analytics";
    fetchedAt: string;
    cache: "live" | "memory" | "redis";
    snapshotStored: boolean;
    dashboardUrl: string;
  };
  warnings: string[];
}

export interface AudienciasError {
  ok: false;
  code: "NOT_CONFIGURED" | "UNAUTHORISED" | "INVALID_QUERY" | "RATE_LIMITED" | "SOURCE_UNAVAILABLE";
  message: string;
}

export type AudienciasResponse = AudienciasReport | AudienciasError;
