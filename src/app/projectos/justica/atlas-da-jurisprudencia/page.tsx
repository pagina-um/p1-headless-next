import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "atlas-da-jurisprudencia";
const edition = "https://atlas-jurisprudencia-pagina-um.pav-1969.chatgpt.site/?edicao=datapolis";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AtlasDaJurisprudenciaPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Atlas da Jurisprudência do PÁGINA UM"
    />
  );
}
