import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "municipios-em-contas";
const project = getProjecto(slug);
const canonical = "https://paginaum.pt" + projectoHref(project);
const meta = projectoMetadata(slug);

export const metadata = {
  ...meta,
  alternates: { canonical },
  openGraph: { ...meta.openGraph, url: canonical },
};

type Query = Record<string, string | string[] | undefined>;

export default async function MunicipiosPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const params = await searchParams;
  const edition = new URL("https://municipios-em-contas-pagina-um.pav-1969.chatgpt.site/");
  const nipc = params.nipc;
  if (typeof nipc === "string" && /^[0-9]{9}$/.test(nipc))
    edition.searchParams.set("nipc", nipc);
  const standalone = edition.href;
  edition.searchParams.set("embed", "1");
  return (
    <>
      <Cabecalho slug={slug} />
      <main className="min-w-0 bg-white">
        <ProjectoAccessBar section={project.seccao}>
          <a
            href={standalone}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-8 items-center rounded-sm border border-stone-300 px-2 text-sm text-stone-800 hover:bg-stone-100"
          >
            Abrir à parte<span className="sr-only"> (nova janela)</span>
          </a>
        </ProjectoAccessBar>
        <iframe
          src={edition.href}
          title={project.title}
          className="block h-[90dvh] w-full border-0"
          allow="clipboard-write"
          loading="eager"
          referrerPolicy="no-referrer"
        />
      </main>
      <Ficha slug={slug} />
    </>
  );
}
