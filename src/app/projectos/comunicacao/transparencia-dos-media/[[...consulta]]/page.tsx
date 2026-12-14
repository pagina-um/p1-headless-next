import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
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

export default async function TransparenciaPage({
  params,
  searchParams,
}: Props) {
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
      <Cabecalho slug="transparencia-dos-media" />
      <main className="min-w-0 bg-white">
        <Consulta key={url.href} initialUrl={url.href} />
      </main>
      <Ficha slug="transparencia-dos-media" />
    </>
  );
}
