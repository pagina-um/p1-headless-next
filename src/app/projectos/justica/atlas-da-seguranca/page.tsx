import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "atlas-da-seguranca";
const edition = "https://rasi-em-numeros-p1.pav-1969.chatgpt.site/";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AtlasDaSegurancaPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Atlas da Segurança do PÁGINA UM"
    />
  );
}
