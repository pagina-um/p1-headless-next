import Link from "next/link";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "escolas-em-contexto";
const edition = "https://escolas-em-contexto.pav-1969.chatgpt.site";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function EscolasEmContextoPage() {
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <nav aria-label="Localização" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-sm text-stone-700">
        <Link href="/projectos" className="underline">Jornalismo de Dados</Link>
        <span aria-hidden="true">/</span>
        <Link href="/projectos/educacao" className="underline">Educação</Link>
        <a href={edition} target="_blank" rel="noopener noreferrer" className="ml-auto underline">Abrir em página própria</a>
      </nav>
      <h1 className="sr-only">Escolas em Contexto</h1>
      <iframe
        src={edition}
        allow="clipboard-write"
        title="Escolas em Contexto — comparação de escolas, evolução histórica e metodologia do índice"
        className="block min-h-0 w-full flex-1 border-0"
      />
    </main>
  );
}
