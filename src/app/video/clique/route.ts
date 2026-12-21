import { PRIMARY_SLOT, validSlot } from "@/video/model";
import { countClick } from "@/video/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const url = new URL(request.url);
  const slot = url.searchParams.get("slot") ?? PRIMARY_SLOT;
  const id = url.searchParams.get("id") || "";
  const h = request.headers;
  const response = new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
  if (
    process.env.VERCEL_ENV !== "production" ||
    !["paginaum.pt", "www.paginaum.pt"].includes(url.hostname) ||
    h.get("origin") !== url.origin ||
    (h.has("sec-fetch-site") && h.get("sec-fetch-site") !== "same-origin") ||
    h.has("purpose") ||
    h.has("sec-purpose") ||
    !validSlot(slot) ||
    !/^[\w-]{11}$/.test(id) ||
    /bot\b|crawler|spider|preview|headless|curl\/|wget\//i.test(
      h.get("user-agent") || ""
    )
  )
    return response;
  try {
    await countClick(id, slot);
  } catch {
    console.error("Video counter unavailable");
  }
  return response;
}
