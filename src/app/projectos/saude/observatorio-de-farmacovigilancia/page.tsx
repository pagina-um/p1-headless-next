import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { pharmacovigilanceSlug as slug } from "@/projectos/farmacovigilancia";
import { getProjecto, projectoMetadata } from "@/projectos/registry";
import { Consulta } from "./Consulta.client";

const canonical = `https://paginaum.pt/projectos/saude/${slug}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function ObservatorioDeFarmacovigilancia() {
  const { seccao, title } = getProjecto(slug);
  return (
    <>
      <Cabecalho slug={slug} />
      <main className="min-w-0 bg-white">
        <ProjectoAccessBar section={seccao} />
        <Consulta title={title} />
      </main>
      <Ficha slug={slug} />
    </>
  );
}
