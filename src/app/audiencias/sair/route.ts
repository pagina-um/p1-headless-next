import { NextResponse } from "next/server";
import { AUDIENCIAS_PRIVATE_HEADERS, AUDIENCIAS_SESSION_COOKIE } from "@/services/audiencias-auth";
import { AudienciasLoginError, requireAudienciasOrigin } from "@/services/audiencias-login";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    requireAudienciasOrigin(request);
    const response = NextResponse.json({ ok: true }, { headers: AUDIENCIAS_PRIVATE_HEADERS });
    response.cookies.set(AUDIENCIAS_SESSION_COOKIE, "", {
      httpOnly: true, secure: true, sameSite: "strict", path: "/audiencias", maxAge: 0,
    });
    return response;
  } catch (error) {
    return NextResponse.json({ ok: false, message: "Não foi possível validar a origem do pedido." }, {
      status: error instanceof AudienciasLoginError ? error.status : 403,
      headers: AUDIENCIAS_PRIVATE_HEADERS,
    });
  }
}
