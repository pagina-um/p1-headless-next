import { publishMagazine } from "@/revistas/publish";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(request: Request) {
  return publishMagazine(request, "principal-cultura");
}
