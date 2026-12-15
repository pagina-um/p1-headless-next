import { NextResponse } from "next/server";
import { cookieName, validInvite } from "../perguntas/acesso";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const url = new URL(request.url),
    token = url.searchParams.get("convite") ?? "";
  if (!validInvite(token))
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  const response = NextResponse.redirect(new URL("/datapolis", url), 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.cookies.set(cookieName, token, {
    httpOnly: true,
    secure: url.protocol === "https:",
    sameSite: "lax",
    path: "/datapolis",
    maxAge: 60 * 60 * 24 * 14,
  });
  return response;
}
