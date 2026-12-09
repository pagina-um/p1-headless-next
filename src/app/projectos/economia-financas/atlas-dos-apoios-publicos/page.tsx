import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { ProjectoEditionLink } from "@/components/projectos/ProjectoEditionLink";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "atlas-dos-apoios-publicos";
const atlas = getProjecto(slug);
const edition = "https://pagina-um-apoios-publicos.pav-1969.chatgpt.site/";
const canonical = `https://paginaum.pt${projectoHref(atlas)}`;
const baseMetadata = projectoMetadata(slug);

export const metadata = {
  ...baseMetadata,
  alternates: { canonical },
  openGraph: { ...baseMetadata.openGraph, url: canonical },
};

export default function AtlasDosApoiosPublicosPage() {
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <ProjectoAccessBar section="economia-financas">
        <ProjectoEditionLink href={edition} />
      </ProjectoAccessBar>
      <h1 className="sr-only">{atlas.title}</h1>
      <iframe src={edition} title={atlas.title} className="block min-h-0 w-full flex-1 border-0" />
    </main>
  );
}
