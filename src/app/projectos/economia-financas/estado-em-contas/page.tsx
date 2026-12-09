import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { projectoMetadata } from "@/projectos/registry";

const portal = "https://estado-em-contas.pav-1969.chatgpt.site/";
const canonical = "https://paginaum.pt/projectos/economia-financas/estado-em-contas";
const project = projectoMetadata("estado-em-contas");
export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default async function EstadoEmContasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const url = new URL(portal);
  for (const [key, value] of Object.entries(await searchParams)) {
    if (value !== undefined) {
      for (const item of Array.isArray(value) ? value : [value]) url.searchParams.append(key, item);
    }
  }
  return (
    <ProjectoEmbed
      slug="estado-em-contas"
      src={url.href}
      title="Estado em Contas — portal interactivo"
    />
  );
}
