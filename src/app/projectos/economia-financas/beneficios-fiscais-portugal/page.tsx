import Link from "next/link";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "beneficios-fiscais-portugal";
const edition = "https://beneficios-fiscais-portugal.pav-1969.chatgpt.site/";
const project = getProjecto(slug);
const canonical = `https://paginaum.pt${projectoHref(project)}`;
const metadataBase = projectoMetadata(slug);

export const metadata = {
  ...metadataBase,
  alternates: { canonical },
  openGraph: { ...metadataBase.openGraph, url: canonical },
};

export default function BeneficiosFiscaisPage() {
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <nav aria-label="Localização" className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b px-4 py-2 text-sm text-stone-700">
        <Link href="/projectos" className="underline">Jornalismo de Dados</Link>
        <span aria-hidden="true">/</span>
        <Link href="/projectos/economia-financas" className="underline">Economia &amp; Finanças</Link>
        <a href={edition} className="ml-auto underline">Abrir em página própria</a>
      </nav>
      <h1 className="sr-only">{project.title}</h1>
      <iframe src={edition} title={project.title} className="block min-h-0 w-full flex-1 border-0" />
    </main>
  );
}
