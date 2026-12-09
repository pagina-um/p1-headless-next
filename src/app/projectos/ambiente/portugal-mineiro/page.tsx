import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "portugal-mineiro";
const edition = "https://portugal-mineiro.pav-1969.chatgpt.site/";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function PortugalMineiroPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Portugal Mineiro — atlas das concessões e dos contratos mineiros"
    />
  );
}
