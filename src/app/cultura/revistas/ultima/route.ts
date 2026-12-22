import { listRevistas } from "@/revistas/store";
import { issueForDisplay } from "@/revistas/model";
export const revalidate = 300;
export async function GET() {
  const issue = (await listRevistas(false, true))[0];
  return Response.json({ issue: issueForDisplay(issue, true) });
}
