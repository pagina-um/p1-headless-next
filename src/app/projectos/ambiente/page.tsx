import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { ProjectoCard } from "@/components/projectos/ProjectoCard";
import { PROJECTOS, SECCOES_PROJECTOS } from "@/projectos/registry";

const section = SECCOES_PROJECTOS.ambiente;
const canonical = "https://paginaum.pt/projectos/ambiente";

export const metadata: Metadata = {
  title: "Ambiente | Jornalismo de Dados | Página UM",
  description: section.description,
  alternates: { canonical },
  openGraph: {
    title: "Ambiente | Jornalismo de Dados do PÁGINA UM",
    description: section.description,
    url: canonical,
  },
};

export default function AmbientePage() {
  const projects = PROJECTOS.filter((project) => project.seccao === "ambiente");
  return (
    <>
      <Header section="Projectos" />
      <main className="mx-auto max-w-7xl px-4 py-8 md:py-12">
        <header className="max-w-3xl">
          <nav aria-label="Localização" className="text-sm font-semibold text-primary-dark">
            <Link href="/projectos" className="underline underline-offset-4">Jornalismo de Dados</Link>
          </nav>
          <h1 className="mt-3 font-serif text-4xl font-bold leading-tight text-stone-900 md:text-6xl">
            {section.title}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-stone-600 md:text-xl">{section.description}</p>
        </header>
        <div className="mt-8 grid gap-5 border-t border-gray-300 pt-6 md:grid-cols-2">
          {projects.map((projecto) => (
            <ProjectoCard key={projecto.slug} projecto={projecto} variant="list" />
          ))}
        </div>
      </main>
      <PostFooter />
    </>
  );
}
