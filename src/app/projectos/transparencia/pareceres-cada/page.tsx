import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "pareceres-cada";
const edition = "https://pagina-um-pareceres-cada.pav-1969.chatgpt.site/";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function PareceresCadaPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      allow="clipboard-write"
      title="Pareceres da Comissão de Acesso aos Documentos Administrativos"
    />
  );
}
