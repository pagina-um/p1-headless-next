import { lookup } from "./motor";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length > 120) return Response.json({}, { status: 400 });
  const result = await lookup(query);
  return Response.json(result, {
    headers: {
      "Cache-Control": result.unavailable.length
        ? "no-store"
        : "public, max-age=300, s-maxage=3600",
    },
  });
}
