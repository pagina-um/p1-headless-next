import { listRevistas } from "@/revistas/store";
import { publicIssue } from "@/revistas/model";
export const revalidate=300;
export async function GET(){
  const issue=(await listRevistas())[0];
  return Response.json({issue:publicIssue(issue)});
}
