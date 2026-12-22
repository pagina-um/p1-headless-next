import { magazineCsv } from "@/revistas/csv";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  return magazineCsv(request, "principal-cultura");
}
