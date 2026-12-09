import { NextResponse } from "next/server";
import { AUDIENCIAS_PRIVATE_HEADERS } from "@/services/audiencias-auth";
import { accessIdentity, normalEmail } from "@/services/audiencias-access-store";
import { accessBody, changeAccess, requireAccessConfig } from "@/services/audiencias-access";
import { AudienciasLoginError } from "@/services/audiencias-login";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 20;
export async function POST(request: Request) {
  try {
    requireAccessConfig();
    if ((await accessIdentity(request.headers))?.role !== "admin") throw new AudienciasLoginError("Acesso reservado à direcção.", 403);
    const body = await accessBody(request);
    const email = normalEmail(body.email);
    if (!email || (body.status !== "approved" && body.status !== "revoked")) throw new AudienciasLoginError("Pedido inválido.", 400);
    const result = await changeAccess(email, body.status);
    return NextResponse.json({ ok: true, ...result }, { headers: AUDIENCIAS_PRIVATE_HEADERS });
  } catch (error) {
    return NextResponse.json({ ok: false, message: error instanceof AudienciasLoginError ? error.message : "Serviço temporariamente indisponível." }, { status: error instanceof AudienciasLoginError ? error.status : 503, headers: AUDIENCIAS_PRIVATE_HEADERS });
  }
}
