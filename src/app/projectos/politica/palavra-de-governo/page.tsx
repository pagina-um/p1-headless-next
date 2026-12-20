import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import { projectoMetadata } from "@/projectos/registry";
import { Arquivo } from "./Arquivo.client";

const slug = "palavra-de-governo";
const canonical = "https://paginaum.pt/projectos/politica/palavra-de-governo";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function PalavraDeGoverno() {
  return (
    <>
      <Cabecalho slug={slug} />
      <main className="min-w-0 bg-white">
        <Arquivo />
      </main>
      <Ficha slug={slug} />
    </>
  );
}
