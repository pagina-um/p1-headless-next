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

// Old cached pages still submit plain clicks. Keep them out of the CTR.
export type BannerEvent = { slug: string } & (
  | { kind: "legacy" }
  | { kind: "view" | "click"; token: string }
);

export async function bannerEvent(
  request: Request,
  environment?: string
): Promise<BannerEvent | null> {
  const slug = projectFromRequest(request, environment);
  if (!slug) return null;
  const kinds = new URL(request.url).searchParams.getAll("evento");
  if (!kinds.length) return { slug, kind: "legacy" };
  const kind = kinds[0];
  if (
    kinds.length !== 1 ||
    (kind !== "view" && kind !== "click") ||
    Number(request.headers.get("content-length")) > 32
  )
    return null;
  const token = await request.text();
  return /^[a-f0-9]{32}$/.test(token) ? { slug, kind, token } : null;
}

// Keep all keys in the same Redis cluster slot.
const key = "{datapolis-banner-v1}:";
export function exposureKey(slug: string, token: string) {
  return key + "shown:" + slug + ":" + token;
}

export function eventKeys(event: BannerEvent, now: Date) {
  const day = lisbonDay(now);
  const keys = [key + "all", key + day];
  if (event.kind !== "legacy")
    keys.push(key + shiftDay(day, -1), exposureKey(event.slug, event.token));
  return keys;
}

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

export const orders = [
  { id: "taxa", label: "Taxa de cliques" },
  { id: "aparicoes", label: "Aparições" },
  { id: "cliques", label: "Cliques associados" },
  { id: "total", label: "Todos os cliques" },
] as const;
export type Order = (typeof orders)[number]["id"];

export function rankProjects(hashes: unknown[], order: Order = "total") {
  const counts = new Map<string, number>();
  for (const hash of hashes) {
    for (const [field, value] of entries(hash)) {
      if (!slugs.has(field.replace(/^(view|click):/, ""))) continue;
      const n = Number(value);
      if (
        (typeof value !== "string" && typeof value !== "number") ||
        !/^\d+$/.test(String(value)) ||
        !Number.isSafeInteger(n)
      )
        throw Error("Invalid count");
      counts.set(field, (counts.get(field) ?? 0) + n);
    }
  }
  const projects = PROJECTOS.map((project) => {
    const views = counts.get("view:" + project.slug) ?? 0;
    const matched = counts.get("click:" + project.slug) ?? 0;
    const clicks = counts.get(project.slug) ?? 0;
    const rate = views ? matched / views : null;
    const score = {
      taxa: rate,
      aparicoes: views,
      cliques: matched,
      total: clicks,
    }[order];
    return { project, views, matched, clicks, rate, score };
  }).sort(
    (a, b) =>
      (b.score ?? -1) - (a.score ?? -1) ||
      b.views - a.views ||
      a.project.title.localeCompare(b.project.title, "pt")
  );
  const total = projects.reduce((sum, row) => sum + row.clicks, 0);
  const views = projects.reduce((sum, row) => sum + row.views, 0);
  const matched = projects.reduce((sum, row) => sum + row.matched, 0);
  let position = 0;
  const rows = projects.map((row, index) => {
    if (!index || projects[index - 1].score !== row.score) position = index + 1;
    return {
      ...row,
      rank:
        row.score === null || (!row.score && order !== "taxa")
          ? null
          : position,
      share: total ? row.clicks / total : 0,
    };
  });
  return {
    rows,
    total,
    views,
    matched,
    rate: views ? matched / views : null,
    active: projects.filter((p) => p.clicks > 0).length,
  };
}
