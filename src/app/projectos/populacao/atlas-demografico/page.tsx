import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import {
  getProjecto,
  projectoHref,
  projectoMetadata,
} from "@/projectos/registry";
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
      <Cabecalho slug="atlas-demografico" />
      <main className="min-w-0 bg-white">
        <Atlas />
      </main>
      <Ficha slug="atlas-demografico" />
    </>
  );
}
