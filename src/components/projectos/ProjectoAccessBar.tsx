import { Salto } from "./Salto";
import Link from "next/link";
import type { ReactNode } from "react";
import { SECCOES_PROJECTOS } from "@/projectos/registry";
import { ProjectoEditionLink } from "./ProjectoEditionLink";

type Section = keyof typeof SECCOES_PROJECTOS;

const trailLink =
  "inline-flex min-h-8 items-center rounded-sm text-stone-600 underline-offset-4 visited:text-stone-600 hover:text-stone-900 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700";

export function ProjectoBreadcrumbs({
  section,
  currentPage,
}: {
  section?: Section;
  currentPage?: string;
}) {
  return (
    <nav aria-label="Localização" className="min-w-0 text-sm">
      <ol className="flex flex-wrap items-center gap-x-1.5">
        <li>
          <Link
            href="/datapolis"
            aria-label="Índice do DATAPOLIS"
            className={trailLink}
          >
            {section && (
              <span className="font-black sm:hidden">
                DATA<span className="text-[#c00010]">POLIS</span>
              </span>
            )}
            <span
              className={section ? "hidden font-black sm:inline" : undefined}
            >
              DATA<span className="text-[#c00010]">POLIS</span>
            </span>
          </Link>
        </li>
        {section && (
          <li className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="text-stone-400">
              /
            </span>
            <Link href={`/projectos/${section}`} className={trailLink}>
              {SECCOES_PROJECTOS[section].title}
            </Link>
          </li>
        )}
        {currentPage && (
          <li
            aria-current="page"
            className="inline-flex items-center gap-1.5 text-stone-700"
          >
            <span aria-hidden="true" className="text-stone-400">
              /
            </span>
            {currentPage}
          </li>
        )}
      </ol>
    </nav>
  );
}

export function ProjectoAccessBar({
  section,
  children,
  ficha = true,
}: {
  section?: Section;
  children?: ReactNode;
  ficha?: boolean;
}) {
  return (
    <div className="shrink-0 border-t-[3px] border-t-[#e10012] border-b border-gray-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-1 gap-y-1 px-2 py-1 min-[360px]:gap-x-2 min-[360px]:px-3 sm:px-4">
        <ProjectoBreadcrumbs section={section} />
        <div className="flex items-center gap-3">
          {ficha && <Salto />}
          {children ?? <ProjectoEditionLink />}
        </div>
      </div>
    </div>
  );
}
