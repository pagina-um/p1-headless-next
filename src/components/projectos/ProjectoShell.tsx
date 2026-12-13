import Image from "next/image";
import { Logo } from "@/components/ui/Logo";
import { PostFooter } from "@/components/post/PostFooter";
import { getProjecto } from "@/projectos/registry";
import { ProjectoIcon } from "@/projectos/icons";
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
export function ProjectoShell({
  slug,
  nav,
  headerImage,
  children,
}: ProjectoShellProps) {
  const projecto = getProjecto(slug);
  const isNatal = slug === "natal-em-contas";
  const published = new Date(projecto.publishedAt).toLocaleDateString("pt-PT", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <>
      <ProjectoAccessBar section={projecto.seccao} />
      <div
        className="bg-white border-b border-gray-200"
        style={{
          borderTop: `4px solid ${headerImage ? "#c39a55" : projecto.color}`,
        }}
      >
        <div
          className={
            headerImage
              ? "relative isolate overflow-hidden bg-[#102e32]"
              : undefined
          }
        >
          {headerImage && (
            <div className="relative h-[clamp(7.5rem,33vw,12rem)] md:absolute md:inset-y-0 md:right-0 md:h-auto md:w-[55%]">
              <Image
                {...headerImage}
                fill
                sizes="(min-width: 768px) 55vw, 100vw"
                priority
                className="object-cover object-[60%_38%]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#102e32] via-transparent to-transparent md:bg-gradient-to-r md:from-[#102e32] md:from-0% md:via-transparent md:via-25%"
              />
              {isNatal && (
                <div className="absolute right-4 top-3 w-28 rounded-sm bg-white/95 px-2.5 py-2 text-black shadow-sm md:right-6 md:top-6 md:w-40 md:px-4 md:py-3">
                  <Logo className="block" />
                </div>
              )}
            </div>
          )}
          <div className="relative mx-auto max-w-7xl px-4">
            <div
              className={
                headerImage
                  ? "pb-6 pt-1 md:w-[49%] md:py-9 md:pr-6 lg:py-11"
                  : "py-8 md:py-12"
              }
            >
              <p
                className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.3em]"
                style={{ color: headerImage ? "#efc77d" : projecto.colorDark }}
              >
                <ProjectoIcon
                  name={projecto.icon}
                  className="w-4 h-4 shrink-0"
                />
                {projecto.kicker}
              </p>
              <h1
                className={`mt-3 max-w-4xl font-serif text-4xl md:text-6xl font-bold leading-[1.05] ${headerImage ? "text-white" : "text-stone-900"}`}
              >
                {projecto.title}
              </h1>
              <p
                className={`mt-4 max-w-2xl text-lg md:text-xl leading-relaxed ${headerImage ? "text-stone-100" : "text-stone-600"}`}
              >
                {projecto.description}
              </p>
              <p
                className={`mt-5 text-[11px] uppercase tracking-wider ${headerImage ? "text-stone-300" : "text-stone-500"}`}
              >
                {isNatal ? "PÁGINA UM" : `${projecto.credits ?? "Página UM"} · ${published}`}
              </p>
            </div>
          </div>
        </div>
        {nav && nav.length > 0 && (
          <ProjectoNav items={nav} color={projecto.colorDark} />
        )}
      </div>
      <main className="projecto-content max-w-7xl mx-auto px-4 py-8 md:py-12">
        {children}
      </main>
      <PostFooter />
    </>
  );
}
