import { bannerEvent } from "@/projectos/bannerStats";
import { recordBannerEvent } from "@/projectos/bannerStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const event = await bannerEvent(request, process.env.VERCEL_ENV).catch(
    () => null
  );
  if (event) {
    try {
      await recordBannerEvent(event);
    } catch {
      console.error("DataPolis click could not be stored");
    }
  }
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
