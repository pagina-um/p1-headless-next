import { listRevistas } from "@/revistas/store";
import { publicIssue } from "@/revistas/model";
import { RevistaCard } from "./RevistaCard";

export async function RevistaBlockServer() {
  const latest = (await listRevistas())[0];
  return <RevistaCard issue={publicIssue(latest)} />;
}
