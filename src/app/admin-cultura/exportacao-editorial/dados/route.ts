import { editorialData } from "@/services/editorial-export-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  return editorialData(request, "cultura");
}
