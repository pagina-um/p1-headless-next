"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, Shuffle } from "lucide-react";
import { DESTAQUES, PROJECT_PROMPTS } from "@/config/destaques";
import { PROJECTOS, projectoHref, type Projecto } from "@/projectos/registry";
import { ProjectoIcon } from "@/projectos/icons";
import { nextProject } from "./bannerRotation";
import { createExposure, observeExposure } from "./bannerExposure";

export function PromoBanner() {
  const pathname = usePathname();
  const [project, setProject] = useState<Projecto>();
  const projectLink = useRef<HTMLAnchorElement>(null);
  const exposure = useMemo(
    () => project && createExposure(project.slug),
    [project]
  );
  useEffect(() => {
    if (exposure && projectLink.current)
      return observeExposure(projectLink.current, exposure);
  }, [exposure]);
  const lastPath = useRef<string | null>(null);
  const current = useRef<string | undefined>(undefined);
  const advance = useCallback(() => {
    const next = nextProject(pathname, current.current);
    current.current = next?.slug;
    setProject(next);
  }, [pathname]);

  // Select in the browser so cached pages do not give every reader the
  // same item. A restored document does not mount a second time.
  useEffect(() => {
    if (lastPath.current !== pathname) {
      lastPath.current = pathname;
      advance();
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) advance();
    }
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, [advance, pathname]);

  const { banner } = DESTAQUES;
  return (
    <nav
      aria-label="Explore o DataPolis"
      className="w-full bg-[linear-gradient(160deg,#2563eb,#1e40af)] text-white"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-2 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-x-5 md:py-2.5">
        <a
          href={banner.href}
          className="group inline-flex w-fit items-center gap-2 whitespace-nowrap rounded-lg text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-white md:gap-3 md:text-[15px]"
        >
          {banner.lead}
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-sm font-black leading-[18px] tracking-tight text-black shadow-sm group-hover:bg-blue-50 md:text-base md:leading-[18px]">
            <svg
              aria-hidden="true"
              viewBox="0 0 76 76"
              width="17"
              height="17"
              fill="#e10012"
            >
              {[
                1, 0.96, 0.88, 0.62, 0.92, 0.78, 0.42, 0.3, 0.85, 0.56, 0.27,
                0.15, 0.65, 0.36, 0.15, 0.08,
              ].map((opacity, i) => (
                <rect
                  key={i}
                  x={(i % 4) * 20}
                  y={Math.floor(i / 4) * 20}
                  width="16"
                  height="16"
                  rx="2.5"
                  opacity={opacity}
                />
              ))}
            </svg>
            <span>
              DATA<span className="text-[#e10012]">POLIS</span>
            </span>
          </span>
        </a>
        <div
          className="col-span-2 row-start-2 min-w-0 md:col-span-1 md:col-start-2 md:row-start-1"
          aria-live="polite"
          aria-atomic="true"
        >
          <a
            ref={projectLink}
            href={project ? projectoHref(project) : banner.href + "#catalogo"}
            onClick={(event) => {
              if (exposure && event.isTrusted && event.button === 0)
                exposure.click();
            }}
            onAuxClick={(event) => {
              if (exposure && event.isTrusted && event.button === 1)
                exposure.click();
            }}
            className="group flex min-h-9 w-fit max-w-full items-center gap-2 rounded-sm text-sm leading-tight focus-visible:outline focus-visible:outline-2 focus-visible:outline-white md:text-[15px] xl:gap-4"
          >
            <span className="inline-flex min-w-0 items-center gap-2 font-semibold underline decoration-white/50 underline-offset-4 group-hover:decoration-white">
              {project && (
                <ProjectoIcon
                  name={project.icon}
                  className="h-4 w-4 shrink-0"
                />
              )}
              <span>
                {project?.title ??
                  `Descubra os ${PROJECTOS.length} projectos de jornalismo de dados`}
              </span>
              <ArrowRight aria-hidden="true" size={16} className="shrink-0" />
            </span>
            {project && (
              <span className="hidden border-l border-white/35 pl-4 text-sm leading-tight text-white/95 lg:block">
                {PROJECT_PROMPTS[project.slug] ?? project.kicker}
              </span>
            )}
          </a>
        </div>
        {project && PROJECTOS.length > 1 && (
          <button
            type="button"
            onClick={advance}
            aria-label="Outro projecto do DataPolis"
            className="col-start-2 row-start-1 inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-white/50 px-3 text-xs font-semibold hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white md:col-start-3 md:text-[13px]"
          >
            <Shuffle size={15} aria-hidden="true" />
            <span>
              Outro<span className="hidden min-[360px]:inline"> projecto</span>
            </span>
          </button>
        )}
      </div>
    </nav>
  );
}
