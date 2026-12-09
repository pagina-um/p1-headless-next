import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "atlas-dos-apoios-publicos";
const atlas = getProjecto(slug);
const edition = "https://pagina-um-apoios-publicos.pav-1969.chatgpt.site/";
const canonical = `https://paginaum.pt${projectoHref(atlas)}`;
const baseMetadata = projectoMetadata(slug);

export const metadata = {
  ...baseMetadata,
  alternates: { canonical },
  openGraph: { ...baseMetadata.openGraph, url: canonical },
};

export default function AtlasDosApoiosPublicosPage() {
  return <ProjectoEmbed slug={slug} src={edition} />;
}
