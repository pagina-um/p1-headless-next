import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { MagazineCover } from "@/components/revistas/RevistaCard";
import { getRevista } from "@/revistas/store";
import {
  issueId,
  issuePath,
  issuePeriod,
  issueSize,
  issueForDisplay,
  readIssuePath,
} from "@/revistas/model";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";

type Props = { params: Promise<{ numero: string }> };
async function load(params: Props["params"], cultura: boolean) {
  const { numero } = await params;
  if (!/^\d{1,6}$/.test(numero) || Number(numero) < 1) notFound();
  const issue = await getRevista(Number(numero), cultura);
  if (!issue) notFound();
  return { issue: issueForDisplay(issue, cultura), numero };
}
export async function editionMetadata(
  { params }: Props,
  cultura: boolean
): Promise<Metadata> {
  const { issue } = await load(params, cultura);
  const prefix = cultura ? "/cultura" : "";
  const title = cultura ? "Suplemento Cultura" : "Revista Semanal";
  return {
    title: title + " n.º " + issue.number + " | PÁGINA UM",
    description: issue.description || issuePeriod(issue),
    alternates: { canonical: prefix + issuePath(issue.number) },
  };
}
export async function MagazineEdition({
  params,
  cultura = false,
}: Props & { cultura?: boolean }) {
  const { issue, numero } = await load(params, cultura);
  const prefix = cultura ? "/cultura" : "";
  const title = cultura ? "Suplemento Cultura" : "Revista Semanal";
  if (numero !== issueId(issue.number))
    redirect(prefix + issuePath(issue.number));
  return (
    <>
      <Header
        section={cultura ? "Cultura" : "Revistas"}
        accentColor={cultura ? "#f5f0e8" : undefined}
      />
      <main className="mx-auto max-w-5xl px-4 py-8 md:py-12">
        <Link
          href={prefix + "/revistas"}
          className="text-sm font-semibold text-primary-dark hover:underline"
        >
          ‹ Arquivo de revistas
        </Link>
        <article className="mt-4 grid grid-cols-1 gap-6 border border-gray-200 bg-white p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-10 md:p-8">
          <a
            href={prefix + readIssuePath(issue.number, "edicao")}
            target="_blank"
            rel="noopener noreferrer"
            className="mx-auto block w-full max-w-[320px]"
            aria-label="Abrir PDF"
          >
            <MagazineCover issue={issue} cultura={cultura} large />
          </a>
          <div className="flex min-w-0 flex-col justify-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-dark">
              {title} · Edição digital n.º {issue.number}
            </p>
            <h1 className="mt-3 font-serif text-4xl font-bold leading-tight">
              {issue.headline || title}
            </h1>
            <p className="mt-3 font-semibold text-stone-700">
              {issuePeriod(issue)}
            </p>
            <p className="mt-4 leading-relaxed text-stone-700">
              {issue.description}
            </p>
            <p className="mt-4 text-sm text-stone-500">
              {[
                issue.pages ? issue.pages + " páginas" : "",
                issueSize(issue.bytes),
                "PDF de acesso livre",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <a
              href={prefix + readIssuePath(issue.number, "edicao")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 w-fit rounded bg-primary px-5 py-3 font-semibold text-white hover:bg-primary-dark"
            >
              Abrir revista em PDF
            </a>
          </div>
        </article>
      </main>
      <PostFooter />
    </>
  );
}
