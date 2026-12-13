import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { projectoMetadata } from "@/projectos/registry";

const slug = "memoria-estatistica-portugal";
const canonical = `https://paginaum.pt/projectos/multitematico/${slug}`;
const site = "https://p1-memoria-estatistica-portugal.pav-1969.chatgpt.site";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function MemoriaEstatisticaPortugal() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={site}
      title="Memória Estatística de Portugal do PÁGINA UM"
    />
  );
}
