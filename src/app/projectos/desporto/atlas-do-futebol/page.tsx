import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "atlas-do-futebol";
const edition = "https://atlas-do-futebol.pav-1969.chatgpt.site";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AtlasDoFutebolPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Atlas do Futebol — resultados, fichas de jogo, classificações e palmarés"
    />
  );
}
