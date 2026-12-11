export const SITE = "https://paginaum.pt";
export const MAX_DAYS = 31;
export const MAX_ASSET_BYTES = 25 * 1024 * 1024;
export const MAX_ZIP_BYTES = 450 * 1024 * 1024;

export function lisbonDay(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find(p => p.type === type)?.value;
  return get("year") + "-" + get("month") + "-" + get("day");
}

export function validDay(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value;
}

export function validRange(from: string, to: string): boolean {
  return validDay(from) && validDay(to) && from <= to &&
    (Date.parse(to) - Date.parse(from)) / 86400000 < MAX_DAYS;
}

export function dayParts(day: string) {
  const [year, month, dayOfMonth] = day.split("-").map(Number);
  return { year, month, day: dayOfMonth };
}

export function utcPublication(dateGmt: string | null | undefined): number | null {
  if (!dateGmt) return null;
  const value = Date.parse(/(?:Z|[+-]\d\d:\d\d)$/i.test(dateGmt) ? dateGmt : dateGmt + "Z");
  return Number.isFinite(value) ? value : null;
}

export function publicArticleUrl(date: string, slug: string): string {
  return SITE + "/" + date.slice(0, 10).replace(/-/g, "/") + "/" + encodeURIComponent(slug);
}

// Only the site's own publishing/media origins, never an arbitrary URL supplied
// by article HTML or by the client. No credentials, ports or redirects.
export function allowedAsset(raw: string, wpUrl?: string): URL | null {
  try {
    const u = new URL(raw, SITE);
    if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
    const wp = wpUrl ? new URL(wpUrl) : null;
    const wpPath = wp ? wp.pathname.replace(/\/+$/, "") + "/wp-content/uploads/" : "";
    const path = u.pathname;
    if (/%(?:2f|5c|2e|25)/i.test(path) || path.includes("\\")) return null;
    const site = ["paginaum.pt", "www.paginaum.pt"].includes(u.hostname);
    if (
      (site && /^\/(?:media|historias|infografias)\//.test(path)) ||
      (wp && u.origin === wp.origin && path.startsWith(wpPath)) ||
      (u.hostname === "p1-media-uploads.s3-accelerate.amazonaws.com" && /^\/\d{4}\/\d{2}\//.test(path)) ||
      (u.hostname === "cdn.shopify.com" && path.startsWith("/s/files/1/0932/3439/7528/files/"))
    ) {
      u.hash = "";
      return u;
    }
  } catch { /* malformed URL */ }
  return null;
}

export function safeName(s: string): string {
  return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^[.-]+/, "").slice(0, 100) || "ficheiro";
}

export function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value);
  // CSV is for humans/spreadsheets; JSON preserves the exact values.
  if (/^[\s]*[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
