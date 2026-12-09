import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { ProjectoEditionLink } from "@/components/projectos/ProjectoEditionLink";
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
