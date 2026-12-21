import { headers } from "next/headers";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { readCulturaClicks } from "@/cultura/clicks";

export async function CulturaClicks() {
  if (editorialExportAuth(new Headers(await headers())) !== "ok") return null;
  const total = await readCulturaClicks().catch(() => null);
  return (
    <section
      aria-label="Cliques no Suplemento Cultura"
      className="mb-4 flex flex-wrap items-center justify-between gap-3 border-l-4 border-primary bg-white px-4 py-3 shadow-sm"
    >
      <div>
        <h2 className="font-serif text-lg font-bold">Suplemento Cultura</h2>
        <p className="text-sm text-stone-600">
          Total de cliques no bloco da página inicial. Inclui cliques repetidos.
        </p>
      </div>
      <strong className="text-xl tabular-nums text-primary-dark">
        {total === null
          ? "Contagem indisponível"
          : `${total.toLocaleString("pt-PT")} ${total === 1 ? "clique" : "cliques"}`}
      </strong>
    </section>
  );
}
