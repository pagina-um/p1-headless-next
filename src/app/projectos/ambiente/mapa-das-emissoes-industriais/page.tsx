import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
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
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Mapa das Emissões Industriais do PÁGINA UM"
      allow="clipboard-write"
    />
  );
}
