import { revalidatePath, revalidateTag } from "next/cache";
import {
  editorialExportAuth,
  editorialExportDenied,
  EDITORIAL_EXPORT_HEADERS,
} from "@/services/editorial-export-auth";
import { saveVideo, VIDEO_TAG } from "@/video/store";
import { PRIMARY_SLOT, validSlot, youtubeId } from "@/video/model";

export async function POST(request: Request) {
  const auth = editorialExportAuth(request.headers);
  if (auth !== "ok") return editorialExportDenied(auth);
  const h = request.headers;
  if (
    h.get("origin") !== new URL(request.url).origin ||
    h.get("content-type")?.split(";")[0] !==
      "application/x-www-form-urlencoded" ||
    Number(h.get("content-length")) > 8192
  ) {
    return new Response("Pedido inválido.", {
      status: 403,
      headers: EDITORIAL_EXPORT_HEADERS,
    });
  }
  const done = (status: string) =>
    new Response(null, {
      status: 303,
      headers: {
        ...EDITORIAL_EXPORT_HEADERS,
        Location: "/admin/video?estado=" + status,
      },
    });
  if (process.env.VERCEL_ENV === "preview") return done("previsualizacao");
  const form = await request.formData();
  const target = String(form.get("slot") ?? PRIMARY_SLOT);
  const slot =
    target === "new" ? crypto.randomUUID().replaceAll("-", "") : target;
  if (!validSlot(slot)) return done("invalido");
  const id = youtubeId(String(form.get("url") || ""));
  const title = String(form.get("title") || "").trim();
  if (!id || !title || title.length > 90) return done("invalido");
  try {
    await saveVideo({ id, title, enabled: form.get("enabled") === "on" }, slot);
  } catch {
    return done("erro");
  }
  revalidateTag(VIDEO_TAG);
  revalidatePath("/");
  return done(target === "new" ? "criado" : "guardado");
}
