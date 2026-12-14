import { Grafia } from "@/components/projectos/Grafia";
import "@/components/projectos/identidade.css";
import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import type { ReactNode } from "react";
import { ProjectoNav } from "@/components/projectos/ProjectoNav.client";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { getProjecto } from "@/projectos/registry";
import { NAV, SLUG, formatDate } from "./_lib/archive";
import manifest from "./data/manifesto.json";

export default function Layout({ children }: { children: ReactNode }) {
  const project = getProjecto(SLUG);

  return (
    <>
      <Grafia />
      <Cabecalho slug={SLUG} />
      <ProjectoAccessBar section={project.seccao} />
      <div className="bg-white">
        <ProjectoNav items={NAV} color="#853653" />
      </div>
      <main className="projecto-content mx-auto max-w-7xl px-4 py-8 md:py-12">
        {children}
      </main>
      <Ficha slug={SLUG} revisto={formatDate(manifest.checkedAt)} />
    </>
  );
}
