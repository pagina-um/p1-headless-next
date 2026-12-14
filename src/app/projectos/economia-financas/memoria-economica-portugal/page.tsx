import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { projectoMetadata } from "@/projectos/registry";

const slug = "memoria-economica-portugal";
const canonical = `https://paginaum.pt/projectos/economia-financas/${slug}`;
const site = "https://p1-memoria-economica-portugal.pav-1969.chatgpt.site";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function MemoriaEconomicaPortugal() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={site}
      title="Memória Económica de Portugal do PÁGINA UM"
    />
  );
}
