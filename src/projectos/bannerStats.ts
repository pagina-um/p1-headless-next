import { PROJECTOS } from "@/projectos/registry";
import { lisbonDay, shiftDay } from "@/revistas/analytics-core";

export const periods = [
  { days: 0, label: "Total acumulado" },
  { days: 1, label: "Hoje" },
  { days: 7, label: "Últimos 7 dias" },
  { days: 30, label: "Últimos 30 dias" },
] as const;
export type Days = (typeof periods)[number]["days"];

const slugs = new Set(PROJECTOS.map((project) => project.slug));
const bots =
  /bot\b|crawler|spider|preview|headless|curl\/|wget\/|lighthouse|python-requests|facebookexternalhit|monitoring|^node$|^undici$/i;

export function projectFromRequest(request: Request, environment?: string) {
  const url = new URL(request.url);
  const headers = request.headers;
  const agent = headers.get("user-agent");
  const targets = url.searchParams.getAll("projecto");
  if (
    environment !== "production" ||
    request.method !== "POST" ||
    !["paginaum.pt", "www.paginaum.pt"].includes(url.hostname) ||
    headers.get("origin") !== url.origin ||
    (headers.has("sec-fetch-site") &&
      headers.get("sec-fetch-site") !== "same-origin") ||
    [
      "purpose",
      "sec-purpose",
      "x-purpose",
      "next-router-prefetch",
      "authorization",
    ].some((name) => headers.has(name)) ||
    !agent ||
    bots.test(agent) ||
    targets.length !== 1 ||
    !slugs.has(targets[0])
  )
    return null;
  return targets[0];
}

// Old tabs send both events. Drop impressions before reading a body or touching storage.
export type BannerEvent = { slug: string };

export async function bannerEvent(
  request: Request,
  environment?: string
): Promise<BannerEvent | null> {
  const slug = projectFromRequest(request, environment);
  if (!slug) return null;
  const kinds = new URL(request.url).searchParams.getAll("evento");
  if (kinds.length === 0) return { slug };
  if (kinds.length !== 1 || kinds[0] !== "click" ||
      Number(request.headers.get("content-length")) > 32) return null;
  return /^[a-f0-9]{32}$/.test(await request.text()) ? { slug } : null;
}

// Retain access to the existing, read-only totals.
const key = "{datapolis-banner-v1}:";
export function periodKeys(days: Days, now: Date) {
  const today = lisbonDay(now);
  return days === 0
    ? [key + "all"]
    : Array.from({ length: days }, (_, index) => key + shiftDay(today, -index));
}

function entries(raw: unknown): [string, unknown][] {
  if (Array.isArray(raw)) {
    if (raw.length % 2) throw Error("Incomplete statistics");
    const result: [string, unknown][] = [];
    for (let i = 0; i < raw.length; i += 2)
      result.push([String(raw[i]), raw[i + 1]]);
    return result;
  }
  if (raw && typeof raw === "object") return Object.entries(raw);
  throw Error("Invalid statistics");
}

export function rankProjects(hashes: unknown[]) {
  const counts = new Map<string, number>();
  for (const hash of hashes) {
    for (const [field, value] of entries(hash)) {
      // Only bare project slugs represent all clicks. The earlier view: and
      // click: fields are presentation metrics, not additional clicks.
      if (!slugs.has(field)) continue;
      const n = Number(value);
      if ((typeof value !== "string" && typeof value !== "number") ||
          !/^\d+$/.test(String(value)) || !Number.isSafeInteger(n))
        throw Error("Invalid count");
      counts.set(field, (counts.get(field) ?? 0) + n);
    }
  }
  const projects = PROJECTOS.map(project => ({
    project, clicks: counts.get(project.slug) ?? 0,
  })).sort((a, b) => b.clicks - a.clicks || a.project.title.localeCompare(b.project.title, "pt"));
  const total = projects.reduce((sum, row) => sum + row.clicks, 0);
  let position = 0;
  const rows = projects.map((row, index) => {
    if (!index || projects[index - 1].clicks !== row.clicks) position = index + 1;
    return {
      ...row,
      rank: row.clicks ? position : null,
      share: total ? row.clicks / total : 0,
    };
  });
  return { rows, total, active: projects.filter((p) => p.clicks > 0).length };
}
