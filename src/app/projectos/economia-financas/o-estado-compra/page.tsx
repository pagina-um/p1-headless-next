import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { projectoMetadata } from "@/projectos/registry";

const slug = "o-estado-compra";
const canonical = `https://paginaum.pt/projectos/economia-financas/${slug}`;
const site = "https://o-estado-compra.pav-1969.chatgpt.site/?embed=1";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function OEstadoCompra() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={site}
      title="O Estado Compra · DATAPOLIS"
    />
  );
}
