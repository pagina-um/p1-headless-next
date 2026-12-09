import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { getProjecto, projectoHref, projectoMetadata } from "@/projectos/registry";
import { Atlas } from "./Atlas.client";

const slug = "atlas-demografico";
const canonical = `https://paginaum.pt${projectoHref(getProjecto(slug))}`;
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function AtlasDemograficoPage() {
  return (
    <>
      <Header section="Projectos" />
      <main className="min-w-0 bg-white">
        <ProjectoAccessBar section="populacao" />
        <h1 className="sr-only">Atlas Demográfico de Portugal</h1>
        <Atlas />
      </main>
      <PostFooter />
    </>
  );
}
