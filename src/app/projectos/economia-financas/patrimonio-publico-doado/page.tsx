import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "patrimonio-publico-doado";
const project = getProjecto(slug);
const edition = "https://patrimonio-publico-doado.pav-1969.chatgpt.site/";
const canonical = `https://paginaum.pt${projectoHref(project)}`;
const baseMetadata = projectoMetadata(slug);

export const metadata = {
  ...baseMetadata,
  alternates: { canonical },
  openGraph: { ...baseMetadata.openGraph, url: canonical },
};

export default function PatrimonioPublicoDoadoPage() {
  return <ProjectoEmbed slug={slug} src={edition} />;
}
