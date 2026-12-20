import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "ensaios-clinicos-portugal";
const edition = "https://ensaios-clinicos-portugal.pav-1969.chatgpt.site/?datapolis=1";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function EnsaiosClinicosPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="Quem financia a investigação clínica?"
    />
  );
}
