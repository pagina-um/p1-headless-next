import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { ProjectoEditionLink } from "@/components/projectos/ProjectoEditionLink";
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
      <ProjectoAccessBar section="ambiente">
        <ProjectoEditionLink href={edition} />
      </ProjectoAccessBar>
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
