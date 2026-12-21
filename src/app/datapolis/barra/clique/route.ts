import { projectFromClick } from "@/projectos/bannerStats";
import { recordBannerClick } from "@/projectos/bannerStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const slug = projectFromClick(request, process.env.VERCEL_ENV);
  if (slug) {
    try {
      await recordBannerClick(slug);
    } catch {
      console.error("DataPolis banner counter unavailable");
    }
  }
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
