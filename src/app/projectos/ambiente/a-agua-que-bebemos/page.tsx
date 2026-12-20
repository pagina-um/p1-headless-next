import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";

const slug = "a-agua-que-bebemos";
const edition = "https://a-agua-que-bebemos.pav-1969.chatgpt.site/?datapolis=1";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AguaQueBebemosPage() {
  return (
    <ProjectoEmbed
      slug={slug}
      src={edition}
      title="A Água que Bebemos · PÁGINA UM"
    />
  );
}
