import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { projectoMetadata } from "@/projectos/registry";

const slug = "observatorio-das-urgencias";
const canonical = `https://paginaum.pt/projectos/saude/${slug}`;
const site = "https://observatorio-das-urgencias.pav-1969.chatgpt.site";
const project = projectoMetadata(slug);

export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default function ObservatorioDasUrgencias() {
  return (
    <>
      <Header section="Projectos" />
      <main className="min-w-0 bg-white">
        <h1 className="sr-only">Observatório das Urgências</h1>
        <iframe
          src={site}
          title="Observatório das Urgências do PÁGINA UM"
          className="block h-[85dvh] w-full border-0"
        />
        <p className="mx-auto max-w-6xl px-4 py-3 text-sm">
          <a className="underline" href={site} target="_blank" rel="noopener noreferrer">
            Abrir o Observatório numa nova janela
          </a>
        </p>
      </main>
      <PostFooter />
    </>
  );
}
