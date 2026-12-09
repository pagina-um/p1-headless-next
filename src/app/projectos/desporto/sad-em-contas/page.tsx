import Link from "next/link";
import { projectoMetadata } from "@/projectos/registry";

const edition = "https://sad-em-contas.pav-1969.chatgpt.site";
export const metadata = {
  ...projectoMetadata("sad-em-contas"),
  alternates: { canonical: "https://paginaum.pt/projectos/desporto/sad-em-contas" },
};

export default function SadEmContasPage() {
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <nav aria-label="Localização" className="flex flex-wrap items-center gap-x-3 border-b px-4 py-2 text-sm text-stone-700">
        <Link href="/projectos" className="underline">Jornalismo de Dados</Link>
        <span aria-hidden="true">/</span>
        <Link href="/projectos/desporto" className="underline">Desporto</Link>
        <a href={edition} className="ml-auto underline">Edição autónoma</a>
      </nav>
      <h1 className="sr-only">SAD em Contas</h1>
      <iframe src={edition} title="SAD em Contas — directório, contas anuais e radar financeiro" className="block min-h-0 w-full flex-1 border-0" />
    </main>
  );
}
