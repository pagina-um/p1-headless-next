import { Cabecalho, Ficha } from "./Identidade";
import edicao from "@/app/projectos/natal-em-contas/data/actualizacao-12-dezembro.json";
import { getProjecto } from "@/projectos/registry";
import { ProjectoNav, ProjectoNavItem } from "./ProjectoNav.client";
import { ProjectoAccessBar } from "./ProjectoAccessBar";

interface ProjectoShellProps {
  /** slug em src/projectos/registry.ts */
  slug: string;
  /** Secções do projecto, quando tem mais do que uma página. */
  nav?: ProjectoNavItem[];
  headerImage?: { src: string; alt: string };
  children: React.ReactNode;
}

/**
 * Moldura comum a todas as páginas de um projecto especial: cabeçalho do site,
 * cabeçalho do projecto (nome, lema, descrição, créditos), navegação entre
 * secções, área de conteúdo e rodapé. As páginas em
 * `src/app/projectos/<slug>/` só têm de fornecer o conteúdo.
 */
export function ProjectoShell({ slug, nav, children }: ProjectoShellProps) {
  const projecto = getProjecto(slug);
  return (
    <>
      <Cabecalho slug={slug} />
      <ProjectoAccessBar section={projecto.seccao} />
      {nav && nav.length > 0 && (
        <div className="bg-white">
          <ProjectoNav items={nav} color="#216083" />
        </div>
      )}
      <main className="projecto-content max-w-7xl mx-auto px-4 py-8 md:py-12">
        {children}
      </main>
      <Ficha
        slug={slug}
        revisto={
          slug === "natal-em-contas"
            ? edicao.date.split("-").reverse().join("/")
            : undefined
        }
      />
    </>
  );
}
