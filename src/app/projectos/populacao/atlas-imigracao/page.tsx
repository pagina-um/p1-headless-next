import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";
import { Atlas } from "./Atlas.client";

const slug = "atlas-imigracao";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AtlasImigracaoPage() {
  return (
    <>
      <Header section="Projectos" />
      <main className="min-w-0 bg-white">
        <ProjectoAccessBar section="populacao" />
        <h1 className="sr-only">Atlas da Imigração em Portugal</h1>
        <Atlas />
      </main>
      <PostFooter />
    </>
  );
}
