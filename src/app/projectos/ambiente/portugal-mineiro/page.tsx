import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { ProjectoEditionLink } from "@/components/projectos/ProjectoEditionLink";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "portugal-mineiro";
const edition = "https://portugal-mineiro.pav-1969.chatgpt.site/";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function PortugalMineiroPage() {
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <ProjectoAccessBar section="ambiente">
        <ProjectoEditionLink href={edition} />
      </ProjectoAccessBar>
      <h1 className="sr-only">Portugal Mineiro</h1>
      <iframe
        src={edition}
        title="Portugal Mineiro — atlas das concessões e dos contratos mineiros"
        className="block min-h-0 w-full flex-1 border-0"
      />
    </main>
  );
}
