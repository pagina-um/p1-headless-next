import Link from "next/link";
import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import catalogue from "./data/catalogo.json";

export const metadata: Metadata = {
  title: "Raio-X às vacinas · Infografias | PÁGINA UM",
  description:
    "Internamentos, óbitos e letalidade hospitalar por doença, idade e ano, de 2000 a 2024.",
  alternates: { canonical: "/infografias/corpus-vacinas" },
};
export default function VaccinesIndex() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-7xl px-4 py-8 md:py-12">
        <h1 className="font-serif text-4xl font-bold">Raio-X às vacinas</h1>
        <p className="my-4 font-body-sans">
          Internamentos, óbitos e letalidade hospitalar por doença, idade e ano,
          de 2000 a 2024.
        </p>
        <nav aria-label="Gráficos por doença">
          <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {catalogue.map((entry) => (
              <li key={entry.slug}>
                <Link
                  className="text-[var(--color-primary)] underline"
                  href={"/infografias/corpus-vacinas/" + entry.slug}
                >
                  {entry.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-6">
          <Link
            href="/2026/08/30/raio-x-as-vacinas-em-portugal"
            className="text-[var(--color-primary)] underline"
          >
            Ler a reportagem
          </Link>
        </p>
      </main>
      <PostFooter />
    </>
  );
}
