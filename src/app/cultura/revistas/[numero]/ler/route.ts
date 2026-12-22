import { magazineMediaUrl } from "@/revistas/model";
import { getRevista } from "@/revistas/store";
import { device, source, shouldCount } from "@/revistas/analytics-core";
import { recordOpening } from "@/revistas/analytics-store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Props = { params: Promise<{ numero: string }> };
const headers = {
  "Cache-Control": "private, no-store, max-age=0, must-revalidate",
  "CDN-Cache-Control": "no-store",
  "Vercel-CDN-Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

async function open(request: Request, { params }: Props, count: boolean) {
  const { numero } = await params;
  const issue =
    /^\d{1,6}$/.test(numero) && (await getRevista(Number(numero), true));
  const url = issue && magazineMediaUrl(issue.pdfUrl, "pdf");
  if (!issue || !url) return new Response(null, { status: 404, headers });
  // Only editorial catalogue destinations, never a request-supplied URL.
  if (count && shouldCount(request, process.env.VERCEL_ENV)) {
    try {
      await recordOpening(
        issue.number,
        source(request),
        device(request.headers),
        new Date(),
        "cultura"
      );
    } catch {
      console.error("Cultura magazine counter unavailable");
    }
  }
  return new Response(null, {
    status: 302,
    headers: { ...headers, Location: url },
  });
}
export async function GET(r: Request, p: Props) {
  return open(r, p, true);
}
export async function HEAD(r: Request, p: Props) {
  return open(r, p, false);
}
