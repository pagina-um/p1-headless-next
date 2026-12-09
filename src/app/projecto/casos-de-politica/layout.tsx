import Image from "next/image";
import type { ReactNode } from "react";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { ProjectoNav } from "@/components/projectos/ProjectoNav.client";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { getProjecto } from "@/projectos/registry";
import { NAV, SLUG, formatDate } from "./_lib/archive";
import manifest from "./data/manifesto.json";

export default function Layout({ children }: { children: ReactNode }) {
  const project = getProjecto(SLUG);

  return (
    <>
      <Header section="Projectos" />
      <ProjectoAccessBar section={project.seccao} />
      <header className="border-b border-gray-200 bg-white">
        <div className="relative isolate overflow-hidden border-t-4 border-blue-700 bg-[#101c33] text-white">
          <div className="relative h-24 sm:h-32 md:absolute md:inset-y-0 md:right-0 md:h-auto md:w-[64%]">
            <Image
              src="/projectos/casos-de-politica/cabecalho.webp"
              alt="Ilustração da Assembleia da República com a balança da Justiça."
              fill
              sizes="(min-width: 768px) 64vw, 100vw"
              priority
              className="object-cover object-[75%_51%]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#101c33] via-transparent to-transparent md:bg-gradient-to-r md:from-[#101c33] md:via-transparent md:to-transparent"
            />
          </div>
          <div className="relative mx-auto max-w-7xl px-4">
            <div className="pb-6 pt-1 md:w-[48%] md:py-8 md:pr-5 lg:py-10">
              <p className="text-[11px] font-semibold uppercase leading-relaxed tracking-[0.18em] text-blue-200">
                {project.kicker}
              </p>
              <h1 className="mt-2 font-serif text-4xl font-bold leading-[1.05] md:text-5xl lg:text-6xl">
                {project.title}
              </h1>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-100 md:text-lg">
                {project.description}
              </p>
              <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[11px] leading-relaxed">
                <span className="font-semibold tracking-wider">{project.credits}</span>
                <span className="text-slate-200">
                  Última actualização ·{" "}
                  <time dateTime={manifest.checkedAt}>{formatDate(manifest.checkedAt)}</time>
                </span>
              </div>
            </div>
          </div>
        </div>
        <ProjectoNav items={NAV} color={project.colorDark} />
      </header>
      <main className="projecto-content mx-auto max-w-7xl px-4 py-8 md:py-12">
        {children}
      </main>
      <PostFooter />
    </>
  );
}
