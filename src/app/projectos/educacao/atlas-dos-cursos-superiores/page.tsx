import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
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
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Atlas dos Cursos Superiores do PÁGINA UM"
      allow="clipboard-write"
    />
  );
}
