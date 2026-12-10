import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import Infografia from "../_components/Infografia";
import { articlePath, chartPath, views } from "../modelo";

type Props = { params: Promise<{ vista: string }> };
function findView(slug: string) {
  const view = views.find((v) => v.slug === slug);
  if (!view) notFound();
  return view;
}
export const dynamicParams = false;
export function generateStaticParams() {
  return views.map((view) => ({ vista: view.slug }));
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const view = findView((await params).vista);
  return {
    title: view.title + " | PÁGINA UM",
    description: view.lead,
    alternates: { canonical: chartPath + "/" + view.slug },
  };
}
export default async function FigurePage({ params }: Props) {
  const view = findView((await params).vista);
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-7xl px-4 py-8 md:py-12">
        <Infografia view={view} />
        <nav
          aria-label="Reportagem e outros gráficos"
          className="mt-4 flex flex-wrap gap-4 text-sm text-primary"
        >
          <Link className="underline" href={articlePath}>
            Ler a reportagem
          </Link>
          <Link href={chartPath} className="underline">
            Ver os cinco gráficos
          </Link>
        </nav>
      </main>
      <PostFooter />
    </>
  );
}
