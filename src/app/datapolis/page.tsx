import { LayoutGrid } from "lucide-react";
import { Registos } from "./Registos";
import { Pergunte } from "./Pergunte";
import { Grafia } from "@/components/projectos/Grafia";
import type { Metadata } from "next";
import { PostFooter } from "@/components/post/PostFooter";
import { Catalogo } from "./Catalogo";
import { Apresentacao } from "@/components/projectos/Apresentacao";

export const metadata: Metadata = {
  title: "DATAPOLIS | Jornalismo de Dados | Página UM",
  alternates: { canonical: "https://paginaum.pt/datapolis" },
  openGraph: {
    title: "DATAPOLIS — Jornalismo de Dados do PÁGINA UM",
    description:
      "Arquivos, observatórios e bases de dados do Página UM, abertos ao escrutínio dos leitores.",
    url: "https://paginaum.pt/datapolis",
    type: "website",
    locale: "pt_PT",
  },
  description:
    "Arquivos, observatórios e bases de dados do Página UM, abertos ao escrutínio dos leitores.",
};

export default function DatapolisPage() {
  return (
    <>
      <Grafia />
      <main className="mx-auto max-w-7xl px-4 pb-16 md:px-8">
        <div className="grid items-center gap-6 border-b-[3px] border-stone-900 py-7 md:grid-cols-2 md:gap-10 md:py-12">
          <h1 className="flex items-center gap-[3%] text-black">
            <svg
              aria-hidden="true"
              viewBox="0 0 76 76"
              className="w-[15%] shrink-0"
              fill="#e10012"
            >
              {[
                1, 0.96, 0.88, 0.62, 1, 0.9, 0.68, 0.48, 0.98, 0.74, 0.54, 0.34,
                0.9, 0.6, 0.38, 0.22,
              ].map((opacity, i) => (
                <rect
                  key={i}
                  x={(i % 4) * 20}
                  y={Math.floor(i / 4) * 20}
                  width="16"
                  height="16"
                  rx="2.5"
                  opacity={opacity}
                />
              ))}
            </svg>
            <span className="font-sans text-[clamp(2rem,10vw,4.6rem)] font-black leading-none tracking-[-.065em] md:text-[min(5.3vw,4.6rem)]">
              DATA<span className="text-[#e10012]">POLIS</span>
              <span className="mt-2 block text-[.24em] font-semibold uppercase tracking-[.24em]">
                Jornalismo de dados
              </span>
            </span>
          </h1>
          <div>
            <p className="font-serif text-2xl font-bold leading-tight md:text-3xl">
              Conhecer a sociedade através dos dados.
            </p>
            <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-2">
              <a
                href="#catalogo"
                className="inline-flex items-center gap-2 font-semibold leading-relaxed text-[#ae0010] underline underline-offset-4"
              >
                <LayoutGrid aria-hidden size={17} /> Ver catálogo
              </a>
              <details className="text-base leading-relaxed text-stone-700 open:w-full">
                <summary className="cursor-pointer font-semibold text-[#ae0010] underline underline-offset-4">
                  Sobre o DATAPOLIS
                </summary>
                <Apresentacao />
              </details>
            </div>
          </div>
        </div>
        <Pergunte />
        <Registos />
        <Catalogo />
      </main>
      <PostFooter />
    </>
  );
}
