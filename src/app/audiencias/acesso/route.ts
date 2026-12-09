import { NextResponse } from "next/server";
import { AUDIENCIAS_PRIVATE_HEADERS } from "@/services/audiencias-auth";
import { ACCESS_COOKIE, ACCESS_TTL, createAccessSession, normalEmail } from "@/services/audiencias-access-store";
import { accessBody, requireAccessConfig, sendAccessCode, verifyAccessCode } from "@/services/audiencias-access";
import { AudienciasLoginError } from "@/services/audiencias-login";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;
export async function POST(request: Request) {
  try {
    requireAccessConfig();
    const body = await accessBody(request);
    const email = normalEmail(body.email);
    if (!email) throw new AudienciasLoginError("Indica um endereço de e-mail válido.", 400);
    if (body.action === "code") {
      await sendAccessCode(request, email);
      return NextResponse.json({ ok: true, message: "Confere o teu e-mail e introduz o código." }, { headers: AUDIENCIAS_PRIVATE_HEADERS });
    }
    if (body.action !== "verify") throw new AudienciasLoginError("Pedido inválido.", 400);
    const result = await verifyAccessCode(request, email, body.code);
    if (!result.identity) return NextResponse.json({ ok: true, message: result.message }, { headers: AUDIENCIAS_PRIVATE_HEADERS });
    const token = await createAccessSession(result.identity);
    const response = NextResponse.json({ ok: true, signedIn: true }, { headers: AUDIENCIAS_PRIVATE_HEADERS });
    response.cookies.set(ACCESS_COOKIE, token, { httpOnly: true, secure: true, sameSite: "strict", path: "/audiencias", maxAge: ACCESS_TTL });
    return response;
  } catch (error) {
    return NextResponse.json({ ok: false, message: error instanceof AudienciasLoginError ? error.message : "Serviço temporariamente indisponível." }, { status: error instanceof AudienciasLoginError ? error.status : 503, headers: AUDIENCIAS_PRIVATE_HEADERS });
  }
}
