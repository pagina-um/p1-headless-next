import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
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
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Escolas em Contexto — comparação de escolas, evolução histórica e metodologia do índice"
      allow="clipboard-write"
    />
  );
}
