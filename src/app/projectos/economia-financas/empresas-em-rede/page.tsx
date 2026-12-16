import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { projectoMetadata } from "@/projectos/registry";

const slug = "empresas-em-rede";
const canonical = `https://paginaum.pt/projectos/economia-financas/${slug}`;
const site = "https://empresas-em-rede.pav-1969.chatgpt.site/?embed=1";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function EmpresasEmRede() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={site}
      title="Empresas em Rede · DATAPOLIS"
    />
  );
}
