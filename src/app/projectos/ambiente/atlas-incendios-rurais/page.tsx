import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "atlas-incendios-rurais";
const atlas = getProjecto(slug);
const path = projectoHref(atlas);
const edition = path + "/edicao";
const canonical = "https://paginaum.pt" + path;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AtlasIncendiosRuraisPage() {
  return (
    <>
      <Cabecalho slug={slug} />
      <main className="min-w-0 bg-white">
        <ProjectoAccessBar section={atlas.seccao}>
          <a
            href={edition}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center rounded-sm border border-stone-300 px-2 text-sm text-stone-800 hover:bg-stone-100"
          >
            Abrir à parte<span className="sr-only"> (nova janela)</span>
          </a>
        </ProjectoAccessBar>
        <iframe
          src={edition + "?datapolis=1"}
          title="Atlas dos Incêndios Rurais do PÁGINA UM"
          className="block h-[90dvh] w-full border-0"
          loading="eager"
        />
      </main>
      <Ficha slug={slug} />
    </>
  );
}
