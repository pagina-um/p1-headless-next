import { weeklyIssues } from "./seed";

export interface Revista {
  number: number;
  from: string;
  to: string;
  headline: string;
  description: string;
  pdfUrl: string;
  coverUrl: string;
  pages?: number;
  bytes?: number;
  updatedAt?: string;
}
export const MAGAZINE_HOST = "p1-media-uploads.s3-accelerate.amazonaws.com";
export const REVISTAS_TAG = "revistas-digitais";
export const REVISTAS_KEY = "revistas:published:v1";
export const MAX_COVER_LENGTH = 200000;

export function issueId(n: number) { return String(n).padStart(3, "0"); }
export function issuePath(n: number) { return "/revistas/" + issueId(n); }
export function readIssuePath(n: number, source?: "homepage" | "arquivo" | "edicao") {
  return issuePath(n) + "/ler" + (source ? "?origem=" + source : "");
}
export function validDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
}
export function magazineMediaUrl(raw: unknown, type: "pdf" | "image"): string | null {
  if (typeof raw !== "string" || raw.length > 2000) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || u.hostname !== MAGAZINE_HOST || u.port ||
        u.username || u.password || u.search || u.hash) return null;
    const path = decodeURIComponent(u.pathname);
    if (!/^\/\d{4}\/(?:0[1-9]|1[0-2])\/[^/\\\x00-\x1f%]+$/.test(path) ||
        path.includes("..")) return null;
    if (type === "pdf" ? !/\.pdf$/i.test(path) : !/\.(?:jpg|jpeg|png|webp)$/i.test(path)) return null;
    return u.href;
  } catch { return null; }
}
export function validCoverData(s: unknown): s is string {
  return typeof s === "string" && s.length <= MAX_COVER_LENGTH &&
    /^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(s);
}
export function parseMagazine(raw: unknown, cultura=false): Revista {
  if (!raw || typeof raw !== "object") throw new Error("Dados da edição inválidos.");
  const r = raw as Record<string, unknown>;
  const number = Number(r.number);
  const pages = r.pages === undefined || r.pages === "" || r.pages === null ? undefined : Number(r.pages);
  if (!Number.isInteger(number) || number < 1 || number > 999999) throw new Error("Número de edição inválido.");
  if (!validDate(r.from) || !validDate(r.to) || r.from > r.to) throw new Error("Período inválido.");
  if (pages !== undefined && (!Number.isInteger(pages) || pages < 1 || pages > 10000)) throw new Error("Número de páginas inválido.");
  const pdfUrl = magazineMediaUrl(r.pdfUrl,"pdf");
  if (!pdfUrl) throw new Error("Indique o endereço HTTPS do PDF na Biblioteca Multimédia do PÁGINA UM (Amazon S3).");
  const cover = typeof r.coverUrl === "string" ? r.coverUrl.trim() : "";
  const bundledCover = cultura
    ? number === 1 && cover === "/revistas/cultura-001.webp"
    : weeklyIssues.some(issue => issue.number === number && issue.coverUrl === cover);
  if (cover && !bundledCover && !magazineMediaUrl(cover,"image") && !validCoverData(cover))
    throw new Error("Capa inválida. Utilize uma imagem do alojamento do jornal ou carregue um JPEG/PNG/WebP.");
  const headline = typeof r.headline === "string" ? r.headline.trim() : "";
  const description = typeof r.description === "string" ? r.description.trim() : "";
  if (headline.length > 160 || description.length > 1200) throw new Error("A apresentação da edição é demasiado longa.");
  const bytes = typeof r.bytes === "number" && Number.isSafeInteger(r.bytes) && r.bytes > 0 ? r.bytes : undefined;
  return { number, from:r.from, to:r.to, headline, description, pdfUrl, coverUrl:cover, pages, bytes,
    ...(typeof r.updatedAt === "string" ? { updatedAt:r.updatedAt } : {}) };
}
const months = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
export function issuePeriod(r: Pick<Revista,"from"|"to">): string {
  const [a,m,d] = r.from.split("-").map(Number), [b,n,e] = r.to.split("-").map(Number);
  if (r.from === r.to) return d+" de "+months[m-1]+" de "+a;
  if (a===b && m===n) return d+" a "+e+" de "+months[m-1]+" de "+a;
  if (a===b) return d+" de "+months[m-1]+" a "+e+" de "+months[n-1]+" de "+a;
  return d+" de "+months[m-1]+" de "+a+" a "+e+" de "+months[n-1]+" de "+b;
}
export function issueSize(bytes?: number): string {
  return bytes ? (bytes/1024/1024).toLocaleString("pt-PT",{maximumFractionDigits:1})+" MB" : "";
}
export function publicIssue(r: Revista): Revista {
  return issueForDisplay(r, false);
}
export function issueForDisplay(r:Revista,cultura:boolean):Revista {
  return {...r, coverUrl:validCoverData(r.coverUrl) ? (cultura?"/cultura":"")+"/revistas/capas/"+issueId(r.number) : r.coverUrl};
}
export function sortIssues(rows: Revista[]): Revista[] {
  return rows.slice().sort((a,b)=>b.number-a.number);
}
