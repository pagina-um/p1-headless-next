import { accessEnabled } from "@/services/audiencias-access-store";
import { NextResponse } from "next/server";
import { AUDIENCIAS_PRIVATE_HEADERS, AUDIENCIAS_SESSION_COOKIE, AUDIENCIAS_SESSION_TTL_SECONDS,
  audienciasAuthStatus, audienciasSessionConfigured, mintAudienciasSession } from "@/services/audiencias-auth";
import { AudienciasLoginError, checkAudienciasLoginRate, readAudienciasCredentials, requireAudienciasOrigin } from "@/services/audiencias-login";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 15;

export async function POST(request: Request) {
  try {
    requireAudienciasOrigin(request);
    if (accessEnabled()) throw new AudienciasLoginError("Utiliza o acesso individual por e-mail.", 403);
    if (!audienciasSessionConfigured()) throw new AudienciasLoginError("A entrada privada ainda não está configurada.", 503);
    await checkAudienciasLoginRate(request);
    const credentials = await readAudienciasCredentials(request);
    const basic = `Basic ${Buffer.from(`${credentials.username}:${credentials.password}`, "utf8").toString("base64")}`;
    if (audienciasAuthStatus(basic) !== "authorised") throw new AudienciasLoginError("Nome de utilizador ou palavra-passe incorrectos.", 401);
    const session = await mintAudienciasSession();
    const response = NextResponse.json({ ok: true }, { headers: AUDIENCIAS_PRIVATE_HEADERS });
    response.cookies.set(AUDIENCIAS_SESSION_COOKIE, session, {
      httpOnly: true, secure: true, sameSite: "strict", path: "/audiencias",
      maxAge: AUDIENCIAS_SESSION_TTL_SECONDS,
    });
    return response;
  } catch (error) {
    const status = error instanceof AudienciasLoginError ? error.status : 503;
    const message = error instanceof AudienciasLoginError ? error.message : "Não foi possível iniciar a sessão. Tente novamente.";
    return NextResponse.json({ ok: false, message }, {
      status, headers: { ...AUDIENCIAS_PRIVATE_HEADERS, ...(status === 429 ? { "Retry-After": "600" } : {}) },
    });
  }
}
