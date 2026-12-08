import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { AUDIENCIAS_PRIVATE_HEADERS, audienciasAuthStatus, isAudienciasPath } from "./services/audiencias-auth";
import {
  ADMIN_USERNAME,
  ADMIN_PASSWORD,
  ADMIN_CULTURA_USERNAME,
  ADMIN_CULTURA_PASSWORD,
} from "./services/config";

export function middleware(request: NextRequest) {
  // Audience data stays private in every environment, including preview builds.
  if (isAudienciasPath(request.nextUrl.pathname)) {
    const auth = audienciasAuthStatus(request.headers.get("authorization"));
    if (auth !== "authorised") {
      const unavailable = auth === "unconfigured";
      return NextResponse.json({
        ok: false,
        code: unavailable ? "NOT_CONFIGURED" : "UNAUTHORISED",
        message: unavailable ? "O acesso privado às audiências ainda não está configurado." : "A consulta das audiências requer autenticação.",
      }, {
        status: unavailable ? 503 : 401,
        headers: { ...AUDIENCIAS_PRIVATE_HEADERS, ...(unavailable ? {} : { "WWW-Authenticate": 'Basic realm="Audiencias PÁGINA UM", charset="UTF-8"' }) },
      });
    }
    const response = NextResponse.next();
    for (const [name, value] of Object.entries(AUDIENCIAS_PRIVATE_HEADERS)) response.headers.set(name, value);
    return response;
  }
  // Check if the path starts with /admin
  if (
    request.nextUrl.pathname.startsWith("/admin") &&
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_VERCEL_TARGET_ENV === "production"
  ) {
    const isCultura =
      request.nextUrl.pathname.startsWith("/admin-cultura");
    const expectedUsername = isCultura
      ? ADMIN_CULTURA_USERNAME
      : ADMIN_USERNAME;
    const expectedPassword = isCultura
      ? ADMIN_CULTURA_PASSWORD
      : ADMIN_PASSWORD;
    const realm = isCultura ? "Admin Cultura Area" : "Admin Area";

    // Get the Authorization header
    const authHeader = request.headers.get("authorization");

    if (!authHeader) {
      // No auth header, return 401 with WWW-Authenticate header
      return new NextResponse(null, {
        status: 401,
        headers: {
          "WWW-Authenticate": `Basic realm="${realm}"`,
        },
      });
    }

    try {
      // Get the credentials from the Authorization header
      const credentials = authHeader.split(" ")[1];
      const [username, password] = atob(credentials).split(":");

      if (username === expectedUsername && password === expectedPassword) {
        // Authentication successful, continue to the route
        return NextResponse.next();
      }

      // Invalid credentials, return 401
      return new NextResponse(null, {
        status: 401,
        headers: {
          "WWW-Authenticate": `Basic realm="${realm}"`,
        },
      });
    } catch (_e) {
      // Error parsing credentials, return 401
      return new NextResponse(null, {
        status: 401,
        headers: {
          "WWW-Authenticate": `Basic realm="${realm}"`,
        },
      });
    }
  }

  // Not an admin route, continue normally
  return NextResponse.next();
}

// Configure the middleware to only run on /admin routes
export const config = {
  matcher: ["/admin/:path*", "/admin-cultura/:path*", "/audiencias/:path*"],
};
