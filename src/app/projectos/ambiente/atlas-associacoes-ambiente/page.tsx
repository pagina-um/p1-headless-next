import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "atlas-associacoes-ambiente";
const edition = "https://atlas-associacoes-ambiente.pav-1969.chatgpt.site";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AtlasAssociacoesAmbientePage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Atlas das Associações de Ambiente do PÁGINA UM"
    />
  );
}
