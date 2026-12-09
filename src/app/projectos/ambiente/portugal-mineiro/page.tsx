import Link from "next/link";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "portugal-mineiro";
const edition = "https://portugal-mineiro.pav-1969.chatgpt.site/";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function PortugalMineiroPage() {
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <nav aria-label="Localização" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-sm text-stone-700">
        <Link href="/projectos" className="underline">Jornalismo de Dados</Link>
        <span aria-hidden="true">/</span>
        <Link href="/projectos/ambiente" className="underline">Ambiente</Link>
        <a href={edition} className="ml-auto underline">Abrir o atlas em página própria</a>
      </nav>
      <h1 className="sr-only">Portugal Mineiro</h1>
      <iframe
        src={edition}
        title="Portugal Mineiro — atlas das concessões e dos contratos mineiros"
        className="block min-h-0 w-full flex-1 border-0"
      />
    </main>
  );
}
