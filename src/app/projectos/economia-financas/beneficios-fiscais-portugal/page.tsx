import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "beneficios-fiscais-portugal";
const edition = "https://beneficios-fiscais-portugal.pav-1969.chatgpt.site/";
const project = getProjecto(slug);
const canonical = `https://paginaum.pt${projectoHref(project)}`;
const metadataBase = projectoMetadata(slug);

export const metadata = {
  ...metadataBase,
  alternates: { canonical },
  openGraph: { ...metadataBase.openGraph, url: canonical },
};

export default function BeneficiosFiscaisPage() {
  return <ProjectoEmbed slug={slug} src={edition} />;
}
