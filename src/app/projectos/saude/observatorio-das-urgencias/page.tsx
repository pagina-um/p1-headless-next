import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { projectoMetadata } from "@/projectos/registry";

const slug = "observatorio-das-urgencias";
const canonical = `https://paginaum.pt/projectos/saude/${slug}`;
const site = "https://observatorio-das-urgencias.pav-1969.chatgpt.site";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function ObservatorioDasUrgencias() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={site}
      title="Observatório das Urgências do PÁGINA UM"
    />
  );
}
