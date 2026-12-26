import { Complemento } from "@/components/projectos/Complemento";
import { DataActualizacao } from "@/components/projectos/DataActualizacao";
import { Ficha } from "@/components/projectos/Identidade";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "saude-as-claras";
const edition = "https://saude-as-claras-pagina-um.pav-1969.chatgpt.site/";
const project = getProjecto(slug);
const canonical = `https://paginaum.pt${projectoHref(project)}`;
const meta = projectoMetadata(slug);

export const metadata = {
  ...meta,
  alternates: { canonical },
  openGraph: { ...meta.openGraph, url: canonical },
};

export default function SaudeAsClarasPage() {
  return (
    <>
      <main id="dp-inicio" tabIndex={-1} className="min-w-0 bg-white">
        <h1 className="sr-only">{project.title}</h1>
        <ProjectoAccessBar section={project.seccao}>
          <a
            href={edition}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center rounded-sm border border-stone-300 px-2 text-sm text-stone-800 hover:bg-stone-100"
          >
            Abrir à parte<span className="sr-only"> (nova janela)</span>
          </a>
        </ProjectoAccessBar>
        <div className="mx-auto max-w-7xl px-4 pb-2"><DataActualizacao slug={slug} /><Complemento slug={slug} /></div>
        <iframe
          src={edition}
          title={project.title}
          className="block h-[90dvh] w-full border-0"
        />
      </main>
      <Ficha slug={slug} />
    </>
  );
}
