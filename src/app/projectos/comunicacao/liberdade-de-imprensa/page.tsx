import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { projectoMetadata } from "@/projectos/registry";

const slug = "liberdade-de-imprensa";
const canonical =
  "https://paginaum.pt/projectos/comunicacao/liberdade-de-imprensa";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function LiberdadeDeImprensa() {
  return (
    <ProjectoEmbed
      slug={slug}
      src="https://liberdade-imprensa-portugal.pav-1969.chatgpt.site/"
      title="Liberdade de Imprensa em Portugal · Ocorrências e perfis"
      allow="clipboard-write"
    />
  );
}
