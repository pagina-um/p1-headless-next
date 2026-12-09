import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { ProjectoEditionLink } from "@/components/projectos/ProjectoEditionLink";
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
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <ProjectoAccessBar section="economia-financas">
        <ProjectoEditionLink href={edition} />
      </ProjectoAccessBar>
      <h1 className="sr-only">{project.title}</h1>
      <iframe src={edition} title={project.title} className="block min-h-0 w-full flex-1 border-0" />
    </main>
  );
}
