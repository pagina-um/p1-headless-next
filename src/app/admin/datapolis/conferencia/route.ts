import {
  editorialExportAuth,
  editorialExportDenied,
  EDITORIAL_EXPORT_HEADERS,
} from "@/services/editorial-export-auth";
import { GET as natal } from "@/app/projectos/natal-em-contas/edicao-publica/route";
import { GET as casos } from "@/app/projecto/casos-de-politica/edicao-publica/route";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const auth = editorialExportAuth(req.headers);
  if (auth !== "ok") return editorialExportDenied(auth);
  return Response.json(
    {
      "casos-de-politica": await casos().json(),
      "natal-em-contas": await natal().json(),
    },
    { headers: EDITORIAL_EXPORT_HEADERS }
  );
}
