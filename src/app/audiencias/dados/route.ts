import { NextResponse } from "next/server";
import { AUDIENCIAS_PRIVATE_HEADERS, audienciasAuthStatus } from "@/services/audiencias-auth";
import { AudienciasQueryError, parseAudienciasFilters } from "@/services/audiencias-query";
import { AudienciasSourceError, getAudienciasReport } from "@/services/audiencias";
import type { AudienciasError } from "@/types/audiencias";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const runtime = "nodejs";
export const maxDuration = 60;

function failure(code: AudienciasError["code"], message: string, status: number) {
  return NextResponse.json({ ok: false, code, message } satisfies AudienciasError, {
    status,
    headers: { ...AUDIENCIAS_PRIVATE_HEADERS, ...(status === 401 ? { "WWW-Authenticate": 'Basic realm="Audiencias PÁGINA UM", charset="UTF-8"' } : {}), ...(status === 429 ? { "Retry-After": "60" } : {}) },
  });
}

export async function GET(request: Request) {
  const auth = audienciasAuthStatus(request.headers.get("authorization"));
  if (auth === "unconfigured") return failure("NOT_CONFIGURED", "O acesso privado às audiências ainda não está configurado.", 503);
  if (auth !== "authorised") return failure("UNAUTHORISED", "A consulta das audiências requer autenticação.", 401);
  try {
    const filters = parseAudienciasFilters(new URL(request.url).searchParams);
    const report = await getAudienciasReport(filters);
    return NextResponse.json(report, { headers: AUDIENCIAS_PRIVATE_HEADERS });
  } catch (error) {
    if (error instanceof AudienciasQueryError) return failure("INVALID_QUERY", error.message, 400);
    if (error instanceof AudienciasSourceError) return failure(error.code, error.message, error.status);
    return failure("SOURCE_UNAVAILABLE", "Não foi possível carregar as audiências. Tente novamente mais tarde.", 502);
  }
}
