import type { Metadata } from "next";
import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import { projectoMetadata } from "@/projectos/registry";
import { archiveUrl, PATH } from "./arquivo";
import { Leitor } from "./Leitor.client";

const project = projectoMetadata("deliberacoes-erc");
const canonical = "https://paginaum.pt" + PATH;

export const metadata: Metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

type Query = Record<string, string | string[] | undefined>;

export default async function DeliberacoesPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) params.set(key, first);
  }
  const url = archiveUrl(params, params.get("original") === "1");
  return (
    <>
      <Cabecalho slug="deliberacoes-erc" />
      <main className="min-w-0 bg-white">
        <Leitor key={url.href} initialUrl={url.href} />
      </main>
      <Ficha slug="deliberacoes-erc" />
    </>
  );
}
