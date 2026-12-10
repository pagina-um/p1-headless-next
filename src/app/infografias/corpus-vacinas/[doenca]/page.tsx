import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import Infografia from "../_components/Infografia";
import catalogue from "../data/catalogo.json";

type PageProps = { params: Promise<{ doenca: string }> };
const base = "/infografias/corpus-vacinas";

function resolveDisease(slug: string) {
  const entry = catalogue.find((item) => item.slug === slug);
  if (!entry) notFound();
  return entry;
}

export const dynamicParams = false;
export function generateStaticParams() {
  return catalogue.map((entry) => ({ doenca: entry.slug }));
}
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const entry = resolveDisease((await params).doenca);
  return {
    title: entry.title + " · Raio-X às vacinas | PÁGINA UM",
    description: entry.lead,
    alternates: { canonical: base + "/" + entry.slug },
  };
}
export default async function DiseasePage({ params }: PageProps) {
  const entry = resolveDisease((await params).doenca);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-7xl px-4 py-8 md:py-12">
        <Infografia entry={entry} />
        <nav
          aria-label="Reportagem e outros gráficos"
          className="mt-4 flex flex-wrap gap-4 font-body-sans text-sm text-[var(--color-primary)]"
        >
          <Link
            href="/2026/08/30/raio-x-as-vacinas-em-portugal"
            className="underline"
          >
            Raio-X às vacinas
          </Link>
          <Link href={base} className="underline">
            Escolher outra doença
          </Link>
        </nav>
      </main>
      <PostFooter />
    </>
  );
}
