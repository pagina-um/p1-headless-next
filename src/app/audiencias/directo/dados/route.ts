import { AUDIENCIAS_PRIVATE_HEADERS, audienciasRequestAuthStatus } from "@/services/audiencias-auth";
import { getLiveReport, liveConfigured } from "@/services/audiencias-live";
import { enrichAudienciasPages } from "@/services/audiencias-metadata";
import type { AudienciasLiveError, AudienciasLiveWindow } from "@/types/audiencias-live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 30;
function error(code: AudienciasLiveError["code"], message: string, status: number) {
  return Response.json({ ok: false, code, message } satisfies AudienciasLiveError, { status, headers: AUDIENCIAS_PRIVATE_HEADERS });
}
export async function GET(request: Request) {
  const auth = await audienciasRequestAuthStatus(request.headers);
  if (auth === "unconfigured") return error("NOT_CONFIGURED", "O acesso privado às audiências ainda não está configurado.", 503);
  if (auth !== "authorised") return error("UNAUTHORISED", "A consulta das audiências requer autenticação.", 401);
  if (!liveConfigured()) return error("NOT_CONFIGURED", "A recepção de audiências em directo ainda não está configurada.", 503);
  const value = new URL(request.url).searchParams.get("minutes") ?? "15";
  if (!["5", "15", "30", "60"].includes(value)) return error("INVALID_QUERY", "Escolha 5, 15, 30 ou 60 minutos.", 400);
  try {
    const report = await getLiveReport(Number(value) as AudienciasLiveWindow);
    const pages = await enrichAudienciasPages(report.pages.map(row => ({ key: row.path, label: row.label, pageviews: row.pageviews, visitors: null })), 1500);
    report.pages = pages.map(row => ({ path: row.path, label: row.title, pageviews: row.pageviews }));
    return Response.json(report, { headers: AUDIENCIAS_PRIVATE_HEADERS });
  } catch { return error("SOURCE_UNAVAILABLE", "Não foi possível consultar os eventos. A informação apresentada pode estar desactualizada.", 503); }
}
