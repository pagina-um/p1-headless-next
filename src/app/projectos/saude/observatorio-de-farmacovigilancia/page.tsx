import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { pharmacovigilanceSite, pharmacovigilanceSlug as slug } from "@/projectos/farmacovigilancia";
import { projectoMetadata } from "@/projectos/registry";

const canonical = `https://paginaum.pt/projectos/saude/${slug}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function ObservatorioDeFarmacovigilancia() {
  return <ProjectoEmbed slug={slug} src={`${pharmacovigilanceSite}/?embed=1`} />;
}
