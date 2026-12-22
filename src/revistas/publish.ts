import { deskAuth, deskConfig, type Desk } from "@/revistas/desk";
import {
  editorialExportDenied,
  EDITORIAL_EXPORT_HEADERS,
} from "@/services/editorial-export-auth";
import {
  parseMagazine,
  REVISTAS_TAG,
  issuePath,
  issueId,
  issueForDisplay,
} from "@/revistas/model";
import {
  verifyMagazinePdf,
  verifyCover,
  discoverWpCover,
} from "@/revistas/media";
import { listRevistas, saveRevista } from "@/revistas/store";
import { revalidatePath, revalidateTag } from "next/cache";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: EDITORIAL_EXPORT_HEADERS });

export async function publishMagazine(request: Request, desk: Desk) {
  const { cultura } = deskConfig(desk);
  const prefix = cultura ? "/cultura" : "";
  const auth = deskAuth(request.headers, desk);
  if (auth !== "ok") return editorialExportDenied(auth);
  if (
    request.headers.get("origin") !== new URL(request.url).origin ||
    request.headers.get("x-revistas-admin") !== "1" ||
    !request.headers.get("content-type")?.startsWith("application/json")
  )
    return json({ error: "Pedido inválido." }, 403);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 210000) return json({ error: "Imagem demasiado grande." }, 413);
  let raw: unknown;
  try {
    const body = await request.text();
    if (body.length > 210000)
      return json({ error: "Imagem demasiado grande." }, 413);
    raw = JSON.parse(body);
  } catch {
    return json({ error: "Dados inválidos." }, 400);
  }
  try {
    const issue = parseMagazine(raw, cultura);
    const previous = (await listRevistas(true, cultura)).find(
      (r) => r.number === issue.number
    );
    if (previous && (raw as Record<string, unknown>).replace !== true)
      return json(
        {
          error:
            "Esta edição já existe. Seleccione a edição no arquivo para a rectificar.",
        },
        409
      );
    if (previous && (previous.from !== issue.from || previous.to !== issue.to))
      return json(
        { error: "Uma rectificação conserva o período e o número da edição." },
        409
      );
    issue.bytes = await verifyMagazinePdf(issue.pdfUrl);
    const suppliedCover = issue.coverUrl;
    if (suppliedCover && suppliedCover !== previous?.coverUrl)
      issue.coverUrl = await verifyCover(suppliedCover);
    else if (
      !suppliedCover &&
      previous?.pdfUrl === issue.pdfUrl &&
      previous.coverUrl
    )
      issue.coverUrl = previous.coverUrl;
    else
      issue.coverUrl =
        suppliedCover ||
        (await discoverWpCover(issue.pdfUrl)) ||
        previous?.coverUrl ||
        "";
    if (!issue.coverUrl)
      return json(
        {
          error:
            "O WordPress não disponibilizou uma miniatura do PDF. Carregue a imagem da primeira página no campo Capa.",
        },
        422
      );
    issue.updatedAt = new Date().toISOString();
    await saveRevista(issue, cultura);
    revalidateTag(REVISTAS_TAG);
    revalidatePath(prefix || "/");
    revalidatePath(prefix + "/revistas");
    revalidatePath(prefix + issuePath(issue.number));
    revalidatePath(prefix + "/revistas/capas/" + issueId(issue.number));
    revalidatePath(prefix + "/revistas/ultima");
    return json({ issue: issueForDisplay(issue, cultura) });
  } catch (e) {
    return json(
      { error: e instanceof Error ? e.message : "Não foi possível publicar." },
      400
    );
  }
}
