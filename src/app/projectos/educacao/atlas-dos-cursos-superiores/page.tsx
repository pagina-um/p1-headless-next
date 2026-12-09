import Link from "next/link";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "atlas-dos-cursos-superiores";
const edition = "https://atlas-dos-cursos-superiores.pav-1969.chatgpt.site";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AtlasDosCursosSuperioresPage() {
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <nav aria-label="Localização" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-sm text-stone-700">
        <Link href="/projectos" className="underline">Jornalismo de Dados</Link>
        <span aria-hidden="true">/</span>
        <Link href="/projectos/educacao" className="underline">Educação</Link>
        <a href={edition} className="ml-auto underline">Abrir em página própria</a>
      </nav>
      <h1 className="sr-only">Atlas dos Cursos Superiores</h1>
      <iframe
        src={edition}
        title="Atlas dos Cursos Superiores do PÁGINA UM"
        allow="clipboard-write"
        className="block min-h-0 w-full flex-1 border-0"
      />
    </main>
  );
}
