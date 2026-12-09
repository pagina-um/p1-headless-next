import Link from "next/link";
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
        <nav aria-label="Localização" className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 text-sm text-primary-dark">
          <Link href="/projectos" className="underline underline-offset-4">Jornalismo de Dados</Link>
          <span aria-hidden="true">/</span>
          <Link href="/projectos/populacao" className="underline underline-offset-4">População</Link>
        </nav>
        <h1 className="sr-only">Atlas da Imigração em Portugal</h1>
        <Atlas />
      </main>
      <PostFooter />
    </>
  );
}
