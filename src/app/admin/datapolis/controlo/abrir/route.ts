import {
  editorialExportAuth,
  editorialExportDenied,
  EDITORIAL_EXPORT_HEADERS,
} from "@/services/editorial-export-auth";
import { PROJECTOS } from "@/projectos/registry";

export const dynamic = "force-dynamic";

// Open the private panel as a top-level page. Embedded sessions may lose cookies.
export function GET(request: Request) {
  const auth = editorialExportAuth(request.headers);
  if (auth !== "ok") return editorialExportDenied(auth);
  const origin = process.env.DATAPOLIS_PANEL_ORIGIN || "";
  const configured = /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.chatgpt\.site$/.test(
    origin
  );
  const url = new URL(request.url);
  const target = configured
    ? new URL(origin)
    : new URL("/admin/datapolis/controlo", url);
  const slug = url.searchParams.get("projecto");
  if (slug && PROJECTOS.some((p) => p.slug === slug))
    target.searchParams.set(configured ? "projecto" : "fila", slug);
  return new Response(null, {
    status: 303,
    headers: {
      ...EDITORIAL_EXPORT_HEADERS,
      "Referrer-Policy": "no-referrer",
      Location: configured ? target.href : target.pathname + target.search,
    },
  });
}
