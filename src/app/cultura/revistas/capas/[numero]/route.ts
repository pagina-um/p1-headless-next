import { getRevista } from "@/revistas/store";
import { validCoverData } from "@/revistas/model";
export const revalidate = 300;
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ numero: string }> }
) {
  const { numero } = await params;
  if (!/^\d{1,6}$/.test(numero)) return new Response(null, { status: 404 });
  const issue = await getRevista(Number(numero), true);
  if (!issue || !validCoverData(issue.coverUrl))
    return new Response(null, { status: 404 });
  const [header, data] = issue.coverUrl.split(",");
  return new Response(new Uint8Array(Buffer.from(data, "base64")), {
    headers: {
      "Content-Type": header.slice(5).split(";")[0],
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
