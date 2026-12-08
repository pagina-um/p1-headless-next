import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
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

export default async function DeliberacoesPage({ searchParams }: { searchParams: Promise<Query> }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) params.set(key, first);
  }
  const url = archiveUrl(params, params.get("original") === "1");
  return (
    <>
      <Header section="Projectos" />
      <main className="min-w-0 bg-white">
        <nav aria-label="Localização" className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3 text-sm">
          <Link className="text-primary-dark underline underline-offset-4" href="/projectos">Projectos</Link>
          <span aria-hidden="true">/</span>
          <Link className="text-primary-dark underline underline-offset-4" href="/projectos/comunicacao">Comunicação</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Deliberações da ERC</span>
        </nav>
        <h1 className="sr-only">Arquivo das Deliberações da ERC</h1>
        <Leitor initialUrl={url.href} />
      </main>
      <PostFooter />
    </>
  );
}
