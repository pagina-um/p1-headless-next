import { listRevistas } from "@/revistas/store";
import { issueForDisplay } from "@/revistas/model";
import { RevistaCard } from "./RevistaCard";

export async function RevistaBlockServer({cultura=false}:{cultura?:boolean}) {
  const latest = (await listRevistas(false,cultura))[0];
  return <RevistaCard issue={issueForDisplay(latest,cultura)} cultura={cultura} />;
}
