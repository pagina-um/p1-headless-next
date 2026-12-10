import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { articlePath, chartPath, views } from "./modelo";

const title = "Vacinas víricas nos registos de internamento";
export const metadata: Metadata = {
  title: title + " | PÁGINA UM",
  description:
    "Idade, sexo, calendário, diagnósticos e hospitais nos registos da ACSS.",
  alternates: { canonical: chartPath },
};
export default function Index() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-5xl px-4 py-8 md:py-12">
        <h1 className="mb-5 font-serif text-4xl font-bold">{title}</h1>
        <nav aria-label="Gráficos da reportagem">
          <ul className="space-y-4">
            {views.map((v) => (
              <li key={v.slug}>
                <Link
                  className="font-semibold text-primary underline"
                  href={chartPath + "/" + v.slug}
                >
                  {v.title}
                </Link>
                <p className="text-sm text-stone-600">{v.lead}</p>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-5">
          <Link href={articlePath} className="text-primary underline">
            Ler a reportagem
          </Link>
        </p>
      </main>
      <PostFooter />
    </>
  );
}
