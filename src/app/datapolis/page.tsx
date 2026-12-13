import type { Metadata } from "next";
import Link from "next/link";
import { PostFooter } from "@/components/post/PostFooter";
import { DatapolisBrand } from "@/components/projectos/DatapolisBrand";
import { ProjectoCard } from "@/components/projectos/ProjectoCard";
import { PROJECTOS, SECCOES_PROJECTOS } from "@/projectos/registry";

export const metadata: Metadata = {
  title: "DATAPOLIS | Jornalismo de Dados | Página UM",
  alternates: { canonical: "https://paginaum.pt/datapolis" },
  openGraph: {
    title: "DATAPOLIS — Jornalismo de Dados do PÁGINA UM",
    description: "Arquivos, observatórios e bases de dados do Página UM, abertos ao escrutínio dos leitores.",
    url: "https://paginaum.pt/datapolis",
    type: "website",
    locale: "pt_PT",
  },
  description:
    "Arquivos, observatórios e bases de dados do Página UM, abertos ao escrutínio dos leitores.",
};

export default function DatapolisPage() {
  const projectos = PROJECTOS.slice().sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );

  return (
    <>
      <main className="max-w-7xl mx-auto px-4 py-8 md:py-12">
        <header className="max-w-3xl">
          <DatapolisBrand />
          <p className="mt-5 text-lg md:text-xl leading-relaxed text-stone-600">
            Arquivos, observatórios e bases de dados que o jornalismo do Página
            UM foi construindo. Todos com fontes, método e dados abertos.
          </p>
        </header>
        {Object.entries(SECCOES_PROJECTOS).map(([slug, section]) => {
          const entries = PROJECTOS.filter((projecto) => projecto.seccao === slug);
          if (!entries.length) return null;
          return (
            <section key={slug} aria-labelledby={slug} className="mt-10 border-t border-gray-300 pt-5">
              <h2 id={slug} className="font-serif text-2xl font-bold text-stone-900 md:text-3xl">
                <Link href={`/projectos/${slug}`} className="underline decoration-gray-300 underline-offset-4 hover:text-stone-700">
                  {section.title}
                </Link>
              </h2>
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                {entries.map((projecto) => (
                  <ProjectoCard key={projecto.slug} projecto={projecto} variant="list" heading="h3" />
                ))}
              </div>
            </section>
          );
        })}
        <section aria-labelledby="outros-projectos" className="mt-10 border-t border-gray-300 pt-5">
          <h2 id="outros-projectos" className="font-serif text-2xl font-bold text-stone-900 md:text-3xl">Outros projectos</h2>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            {projectos.filter((projecto) => !projecto.seccao).map((projecto) => (
              <ProjectoCard key={projecto.slug} projecto={projecto} variant="list" heading="h3" />
            ))}
          </div>
        </section>
      </main>
      <PostFooter />
    </>
  );
}
