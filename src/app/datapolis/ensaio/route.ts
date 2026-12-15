import { NextResponse } from "next/server";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const response = NextResponse.redirect(
    new URL("/datapolis#pergunte-titulo", request.url),
    303
  );
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}
