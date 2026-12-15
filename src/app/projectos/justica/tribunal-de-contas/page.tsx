import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "tribunal-de-contas";
const edition = "https://datapolis-tribunal-de-contas-p1.pav-1969.chatgpt.site/?edicao=datapolis";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function TribunalDeContasPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      allow="clipboard-write"
      title="Tribunal de Contas | DATAPOLIS do PÁGINA UM"
    />
  );
}
