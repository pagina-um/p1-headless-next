import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "farmaceuticas-imprensa";
const edition = "https://farmaceuticas-imprensa-pagina-um.pav-1969.chatgpt.site/?datapolis=1";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function FarmaceuticasImprensaPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Farmacêuticas &amp; Imprensa — Quem financia a informação sobre saúde?"
    />
  );
}
