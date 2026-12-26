import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { editorialExportAuth, editorialExportDenied, EDITORIAL_EXPORT_HEADERS } from "./services/editorial-export-auth";
import { AUDIENCIAS_PRIVATE_HEADERS, audienciasRequestAuthStatus, isAudienciasPath } from "./services/audiencias-auth";
import {
  ADMIN_USERNAME,
  ADMIN_PASSWORD,
  ADMIN_CULTURA_USERNAME,
  ADMIN_CULTURA_PASSWORD,
} from "./services/config";

export async function middleware(request: NextRequest) {
  const editorialPath = request.nextUrl.pathname;
  if (editorialPath === "/admin-memoria" || editorialPath.startsWith("/admin-memoria/") || editorialPath === "/admin/video" || editorialPath.startsWith("/admin/video/") || editorialPath === "/admin/datapolis" || editorialPath.startsWith("/admin/datapolis/") || editorialPath === "/admin/exportacao-editorial" || editorialPath.startsWith("/admin/exportacao-editorial/") || editorialPath === "/admin/revistas" || editorialPath.startsWith("/admin/revistas/")) {
    const auth = editorialExportAuth(request.headers);
    if (auth !== "ok") return editorialExportDenied(auth);
    const response = NextResponse.next();
    for (const [name, value] of Object.entries(EDITORIAL_EXPORT_HEADERS)) response.headers.set(name, value);
    return response;
  }
  // Audience data stays private in every environment, including preview builds.
  if (isAudienciasPath(request.nextUrl.pathname)) {
    const pathname = request.nextUrl.pathname;
    const isEntry = pathname === "/audiencias/entrar" && ["GET", "HEAD"].includes(request.method);
    const isLogin = pathname === "/audiencias/entrar/autenticar" && request.method === "POST";
    const isLogout = pathname === "/audiencias/sair" && request.method === "POST";
    const isIndividualAccess = pathname === "/audiencias/acesso" && request.method === "POST";
    if (isEntry || isLogin || isLogout || isIndividualAccess) {
      const response = NextResponse.next();
      for (const [name, value] of Object.entries(AUDIENCIAS_PRIVATE_HEADERS)) response.headers.set(name, value);
      return response;
    }
    const auth = await audienciasRequestAuthStatus(request.headers);
    if (auth !== "authorised") {
      const unavailable = auth === "unconfigured";
      if (!unavailable && ["GET", "HEAD"].includes(request.method) && ["/audiencias", "/audiencias/", "/audiencias/directo", "/audiencias/directo/"].includes(pathname)) {
        const response = NextResponse.redirect(new URL("/audiencias/entrar", request.url));
        for (const [name, value] of Object.entries(AUDIENCIAS_PRIVATE_HEADERS)) response.headers.set(name, value);
        return response;
      }
      return NextResponse.json({
        ok: false,
        code: unavailable ? "NOT_CONFIGURED" : "UNAUTHORISED",
        message: unavailable ? "O acesso privado às audiências ainda não está configurado." : "A consulta das audiências requer autenticação.",
      }, {
        status: unavailable ? 503 : 401,
        headers: AUDIENCIAS_PRIVATE_HEADERS,
      });
    }
    const response = NextResponse.next();
    for (const [name, value] of Object.entries(AUDIENCIAS_PRIVATE_HEADERS)) response.headers.set(name, value);
    return response;
  }
  // The Cultura magazine desk is private even in preview deployments.
  const cultureMagazine = editorialPath === "/admin-cultura/exportacao-editorial" ||
    editorialPath.startsWith("/admin-cultura/exportacao-editorial/") ||
    editorialPath === "/admin-cultura/estatisticas" ||
    editorialPath.startsWith("/admin-cultura/estatisticas/") ||
    editorialPath === "/admin-cultura/revistas" ||
    editorialPath.startsWith("/admin-cultura/revistas/");
  // Check if the path starts with /admin
  if (
    cultureMagazine || (request.nextUrl.pathname.startsWith("/admin") &&
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PUBLIC_VERCEL_TARGET_ENV === "production")
  ) {
    const isCultura =
      request.nextUrl.pathname.startsWith("/admin-cultura");
    const expectedUsername = isCultura
      ? ADMIN_CULTURA_USERNAME
      : ADMIN_USERNAME;
    const expectedPassword = isCultura
      ? ADMIN_CULTURA_PASSWORD
      : ADMIN_PASSWORD;
    if (cultureMagazine && (!expectedUsername || !expectedPassword)) {
      return new Response("Acesso não configurado.", { status: 503, headers: EDITORIAL_EXPORT_HEADERS });
    }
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
        const response = NextResponse.next();
        if (cultureMagazine) {
          for (const [name, value] of Object.entries(EDITORIAL_EXPORT_HEADERS)) response.headers.set(name, value);
        }
        return response;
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
  matcher: ["/admin-memoria/:path*", "/admin/:path*", "/admin-cultura/:path*", "/audiencias/:path*"],
};
