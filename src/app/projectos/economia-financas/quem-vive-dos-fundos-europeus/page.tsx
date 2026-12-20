import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "quem-vive-dos-fundos-europeus";
const edition = "https://fundos-europeus-pagina-um.pav-1969.chatgpt.site/?datapolis=1";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function FundosEuropeusPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      allow="clipboard-write"
      title="Quem vive dos fundos europeus? | PÁGINA UM"
    />
  );
}
