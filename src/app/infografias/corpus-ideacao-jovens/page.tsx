import Link from "next/link";
import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { articlePath, catalogue, chartsPath } from "./modelo";

const title = "Ideação suicida e auto-lesão nos hospitais públicos";
export const metadata: Metadata = {
  title: title + " | PÁGINA UM",
  description: "Internamentos por ano, sexo e grupo etário, de 2017 a 2024.",
  alternates: { canonical: chartsPath },
};
export default function Figures() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-5xl px-4 py-8 md:py-12">
        <h1 className="mb-6 font-serif text-4xl font-bold">{title}</h1>
        <nav aria-label="Gráficos da reportagem" className="font-body-sans">
          <ul className="space-y-4">
            {catalogue.map((v) => (
              <li key={v.slug}>
                <Link
                  className="font-semibold text-[var(--color-primary)] underline"
                  href={chartsPath + "/" + v.slug}
                >
                  {v.title}
                </Link>
                <p className="text-sm text-stone-600">{v.lead}</p>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-6">
          <Link
            href={articlePath}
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
