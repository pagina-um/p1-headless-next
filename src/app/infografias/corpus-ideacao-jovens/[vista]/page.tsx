import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import Infografia from "../_components/Infografia";
import { articlePath, catalogue, chartsPath } from "../modelo";

type PageProps = { params: Promise<{ vista: string }> };
function resolve(slug: string) {
  const view = catalogue.find((v) => v.slug === slug);
  if (!view) notFound();
  return view;
}
export const dynamicParams = false;
export function generateStaticParams() {
  return catalogue.map((v) => ({ vista: v.slug }));
}
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const view = resolve((await params).vista);
  return {
    title: view.title + " | PÁGINA UM",
    description: view.lead,
    alternates: { canonical: chartsPath + "/" + view.slug },
  };
}
export default async function ViewPage({ params }: PageProps) {
  const view = resolve((await params).vista);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-7xl px-4 py-8 md:py-12">
        <Infografia view={view} />
        <nav
          aria-label="Reportagem e outros gráficos"
          className="mt-4 flex flex-wrap gap-4 font-body-sans text-sm text-[var(--color-primary)]"
        >
          <Link href={articlePath} className="underline">
            Ler a reportagem
          </Link>
          <Link href={chartsPath} className="underline">
            Ver os três gráficos
          </Link>
        </nav>
      </main>
      <PostFooter />
    </>
  );
}
