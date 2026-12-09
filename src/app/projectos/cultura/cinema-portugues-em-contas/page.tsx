import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const project = getProjecto("cinema-portugues-em-contas");
const edition = "https://cinema-portugues-em-contas.pav-1969.chatgpt.site/";
const canonical = `https://paginaum.pt${projectoHref(project)}`;
const baseMetadata = projectoMetadata(project.slug);

export const metadata = {
  ...baseMetadata,
  alternates: { canonical },
  openGraph: { ...baseMetadata.openGraph, url: canonical },
};

export default function CinemaPortuguesEmContasPage() {
  return <ProjectoEmbed slug={project.slug} src={edition} />;
}
