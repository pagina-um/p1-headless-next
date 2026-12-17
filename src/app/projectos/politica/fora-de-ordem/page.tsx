import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { projectoMetadata } from "@/projectos/registry";
import { Arquivo } from "./Arquivo.client";

const slug = "fora-de-ordem";
const canonical = "https://paginaum.pt/projectos/politica/fora-de-ordem";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function ForaDeOrdem() {
  return (
    <>
      <Cabecalho slug={slug} />
      <main className="min-w-0 bg-white">
        <ProjectoAccessBar section="politica" />
        <Arquivo />
      </main>
      <Ficha slug={slug} />
    </>
  );
}
