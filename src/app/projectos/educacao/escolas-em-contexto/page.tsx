import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { ProjectoEditionLink } from "@/components/projectos/ProjectoEditionLink";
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
      <ProjectoAccessBar section="educacao">
        <ProjectoEditionLink href={edition} newWindow />
      </ProjectoAccessBar>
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
