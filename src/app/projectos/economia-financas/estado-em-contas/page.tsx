import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { projectoMetadata } from "@/projectos/registry";

const portal = "https://estado-em-contas.pav-1969.chatgpt.site/";
const canonical = "https://paginaum.pt/projectos/economia-financas/estado-em-contas";
const project = projectoMetadata("estado-em-contas");
export const metadata = {
  ...project,
  alternates: { canonical },
  openGraph: { ...project.openGraph, url: canonical },
};

export default async function EstadoEmContasPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const url = new URL(portal);
  for (const [key, value] of Object.entries(await searchParams)) {
    if (value !== undefined) {
      for (const item of Array.isArray(value) ? value : [value]) url.searchParams.append(key, item);
    }
  }
  return (
    <>
      <Header section="Projectos" />
      <main>
        <h1 className="sr-only">Estado em Contas</h1>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-primary-dark">
          <nav aria-label="Localização">
            <Link href="/projectos">Projectos</Link> / <Link href="/projectos/economia-financas">Economia &amp; Finanças</Link>
          </nav>
          <a href={url.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Abrir o Estado em Contas em página própria</a>
        </div>
        <iframe src={url.href} title="Estado em Contas — portal interactivo" className="block h-[90dvh] w-full border-0" />
      </main>
      <PostFooter />
    </>
  );
}
