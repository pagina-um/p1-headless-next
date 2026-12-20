import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "os-interesses-do-poder";
const project = getProjecto(slug);
const canonical = "https://paginaum.pt" + projectoHref(project);
const meta = projectoMetadata(slug);

export const metadata = {
  ...meta,
  alternates: { canonical },
  openGraph: { ...meta.openGraph, url: canonical },
};

type Query = Record<string, string | string[] | undefined>;

export default async function InteressesPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const params = await searchParams;
  const edition = new URL("https://os-interesses-do-poder.pav-1969.chatgpt.site/");
  // Pass only public identifiers and supported directory filters to the reader.
  for (const [key, pattern] of Object.entries({
    titular: /^[1-9][0-9]{0,8}$/,
    declaracao: /^[1-9][0-9]{0,8}$/,
    vista: /^(interesses|substituicoes)$/,
    metodologia: /^1$/,
    q: /^.{1,160}$/,
  })) {
    const value = params[key];
    if (typeof value === "string" && pattern.test(value))
      edition.searchParams.set(key, value);
  }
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
