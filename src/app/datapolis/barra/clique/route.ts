import { bannerEvent } from "@/projectos/bannerStats";
import { recordBannerEvent } from "@/projectos/bannerStore";
import { KVWriteError } from "@/services/kv-write";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const event = await bannerEvent(request, process.env.VERCEL_ENV).catch(
    () => null
  );
  if (event) {
    try {
      await recordBannerEvent(event);
    } catch (error) {
      console.error("DataPolis banner counter unavailable",
        error instanceof KVWriteError ? error.message : "connection or configuration");
    }
  }
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
