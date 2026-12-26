import { catalog } from "@/app/admin/datapolis/catalogo";
import { Store, day } from "@/app/admin/datapolis/estado";
import { edicoes } from "@/projectos/datas";

export const dynamic = "force-dynamic";

export async function GET() {
  const dates = { ...edicoes };
  try {
    const rows = await new Store(catalog).read(Object.keys(catalog));
    for (const { slug, state } of rows) {
      const published = state.history.find(r =>
        r.outcome === "published" && r.proof && r.digest
      );
      if (published && day(published.at) > (dates[slug] || "")) {
        dates[slug] = day(published.at);
      }
    }
  } catch {
    return Response.json(edicoes, { headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(dates, { headers: {
    "Cache-Control": "public, max-age=60, s-maxage=300"
  } });
}
