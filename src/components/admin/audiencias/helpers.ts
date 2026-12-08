import type { AudienciasFilters } from "@/types/audiencias";

export const LISBON_TIMEZONE = "Europe/Lisbon";
export const numberFormat = new Intl.NumberFormat("pt-PT");

export function lisbonToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: LISBON_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function shiftDate(value: string, days: number): string {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function formatDate(value: string, includeYear = false): string {
  const date = new Date(value.length === 10 ? `${value}T12:00:00Z` : value);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: LISBON_TIMEZONE,
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" as const } : {}),
  }).format(date);
}

export function formatPeriod(from: string, to: string): string {
  return from === to
    ? formatDate(from, true)
    : `${formatDate(from)} — ${formatDate(to, true)}`;
}

export function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: LISBON_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/** Convert the inclusive source boundary to the start of the first excluded hour. */
export function exclusivePeriodEnd(until: string): string {
  const instant = Date.parse(until);
  return Number.isFinite(instant) ? new Date(instant + 1).toISOString() : "";
}

export function formatPeriodCutoff(until: string): string {
  const date = new Date(exclusivePeriodEnd(until));
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: LISBON_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "shortOffset",
  }).format(date);
}

export function normaliseText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-PT")
    .trim();
}

/** Escape spreadsheet formula prefixes, including prefixes hidden behind whitespace. */
export function csvCell(value: string | number | null): string {
  let text = value === null ? "" : String(value);
  if (/^[\s\uFEFF]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function createCsv(rows: (string | number | null)[][]): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
}

export function filterQuery(filters: AudienciasFilters): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== "") query.set(key, String(value));
  }
  return query.toString();
}

export function publicPageUrl(path: string): string | null {
  if (!path.startsWith("/") || path.startsWith("//") || /[\r\n\\]/.test(path)) {
    return null;
  }
  try {
    const url = new URL(path, "https://paginaum.pt");
    return url.origin === "https://paginaum.pt" ? url.href : null;
  } catch {
    return null;
  }
}

export function percentOf(value: number, total: number): string {
  if (!total) return "0%";
  return new Intl.NumberFormat("pt-PT", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(value / total);
}
