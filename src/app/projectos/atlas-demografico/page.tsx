import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { projectoMetadata } from "@/projectos/registry";
import { Atlas } from "./Atlas.client";

const slug = "atlas-demografico";
const canonical = `https://paginaum.pt/projectos/${slug}`;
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
        <h1 className="sr-only">Atlas Demográfico de Portugal</h1>
        <Atlas />
      </main>
      <PostFooter />
    </>
  );
}
