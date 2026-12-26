import Link from "next/link";
import { headers } from "next/headers";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import {
  PROJECTOS,
  SECCOES_PROJECTOS,
  projectoHref,
} from "@/projectos/registry";
import { catalog } from "./catalogo";
import { reasons } from "./estado";
import Panel from "./Painel";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Central DATAPOLIS | PÁGINA UM",
  robots: { index: false, follow: false },
};

export default async function Central() {
  if (editorialExportAuth(new Headers(await headers())) !== "ok")
    return <main>Acesso reservado à administração.</main>;
  const projects = PROJECTOS.filter(
    (p) => p.slug !== "corpus" && Object.hasOwn(catalog, p.slug)
  ).map((p) => ({
    slug: p.slug,
    title: p.title,
    url: projectoHref(p),
    section: p.seccao ? SECCOES_PROJECTOS[p.seccao].title : "Sem secção",
    panel: !!process.env.DATAPOLIS_PANEL_ORIGIN,
    ...catalog[p.slug],
  }));
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 text-stone-900 sm:px-7">
      <Link href="/admin" className="text-sm underline">
        Voltar à administração
      </Link>
      <div className="mt-6 border-t-4 border-red-800 pt-4">
        <p className="font-bold uppercase tracking-widest text-red-800">
          DATAPOLIS
        </p>
        <h1 className="font-serif text-3xl font-bold md:text-5xl">
          Central de actualizações
        </h1>
        <p className="mt-3 max-w-3xl text-sm text-stone-600">
          A Central coordena a recolha às 04h59, 09h59, 18h59, 21h59 e 23h59 de
          Lisboa. Os projectos com rotina própria seguem os seus horários. Cada
          rotina valida as novidades, publica e volta a ler a edição pública.
          Sem novidades, mantém a edição. O CORPUS tem gestão autónoma.
        </p>
      </div>
      <Link
        href="/admin/datapolis/cliques"
        prefetch={false}
        className="mt-4 mr-2 inline-block rounded bg-blue-800 px-4 py-3 font-semibold text-white hover:bg-blue-900"
      >
        Cliques na barra azul
      </Link>
      <a
        href="/admin/datapolis/controlo/abrir"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 mr-2 inline-block rounded bg-teal-800 px-4 py-3 font-semibold text-white hover:bg-teal-900"
      >
        Painel de controlo · Verificações e histórico ↗
      </a>
      <Link
        href="/admin/datapolis/radar"
        prefetch={false}
        className="mt-4 inline-block rounded bg-red-800 px-4 py-3 font-semibold text-white hover:bg-red-900"
      >
        Radar de investigação · Pistas e alertas →
      </Link>
      <Link
        href="/admin/datapolis/cobertura"
        prefetch={false}
        className="mt-4 block font-semibold text-red-800 underline"
      >
        Conferir a cobertura da pesquisa nas bases de dados
      </Link>
      <a
        href="https://fi-redaccao-pagina-um.pav-1969.chatgpt.site/"
        rel="noopener noreferrer"
        target="_blank"
        className="mt-4 block font-semibold text-teal-800 underline"
      >
        Farmacêuticas &amp; Imprensa · Revisão editorial reservada
      </a>
      <Panel projects={projects} reasons={reasons} />
    </main>
  );
}
