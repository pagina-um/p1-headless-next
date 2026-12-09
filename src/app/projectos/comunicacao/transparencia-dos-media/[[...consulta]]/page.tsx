import type { Metadata } from "next";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { projectoMetadata } from "@/projectos/registry";
import { Consulta } from "../Consulta.client";
import { PROJECT_PATH, readingUrl } from "../consulta";

const project = projectoMetadata("transparencia-dos-media");
const canonical = "https://paginaum.pt" + PROJECT_PATH;

export const metadata: Metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

type Props = {
  params: Promise<{ consulta?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function TransparenciaPage({ params, searchParams }: Props) {
  const [{ consulta = [] }, query] = await Promise.all([params, searchParams]);
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (typeof value === "string") search.append(name, value);
    else if (value) value.forEach((v) => search.append(name, v));
  }
  const url = readingUrl("/" + consulta.join("/"), search.toString());
  if (!url) notFound();

  return (
    <>
      <Header section="Projectos" />
      <main className="min-w-0 bg-white">
        <ProjectoAccessBar section="comunicacao" currentPage="Transparência dos Media" />
        <h1 className="sr-only">Transparência dos Media</h1>
        <Consulta key={url.href} initialUrl={url.href} />
      </main>
      <PostFooter />
    </>
  );
}
