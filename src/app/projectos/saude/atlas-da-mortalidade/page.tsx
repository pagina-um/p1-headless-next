import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { projectoMetadata } from "@/projectos/registry";

const slug = "atlas-da-mortalidade";
const canonical = `https://paginaum.pt/projectos/saude/${slug}`;
const site = "https://observatorio-mortalidade-sico.pav-1969.chatgpt.site";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AtlasDaMortalidade() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={site}
      title="Atlas da Mortalidade do PÁGINA UM"
    />
  );
}
