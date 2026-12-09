import Link from "next/link";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "mapa-das-emissoes-industriais";
const edition = "https://mapa-emissoes-industriais.pav-1969.chatgpt.site";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function MapaDasEmissoesIndustriaisPage() {
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <nav aria-label="Localização" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-sm text-stone-700">
        <Link href="/projectos" className="underline">Jornalismo de Dados</Link>
        <span aria-hidden="true">/</span>
        <Link href="/projectos/ambiente" className="underline">Ambiente</Link>
        <a href={edition} className="ml-auto underline">Abrir em página própria</a>
      </nav>
      <h1 className="sr-only">Mapa das Emissões Industriais</h1>
      <iframe
        src={edition}
        title="Mapa das Emissões Industriais do PÁGINA UM"
        allow="clipboard-write"
        className="block min-h-0 w-full flex-1 border-0"
      />
    </main>
  );
}
