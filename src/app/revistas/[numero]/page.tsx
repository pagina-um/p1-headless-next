import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { MagazineCover } from "@/components/revistas/RevistaCard";
import { getRevista } from "@/revistas/store";
import { issueId, issuePath, issuePeriod, issueSize, publicIssue, readIssuePath } from "@/revistas/model";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";

export const revalidate = 300;
type Props = { params: Promise<{numero:string}> };
async function load(params: Props["params"]) {
  const {numero} = await params;
  if (!/^\d{1,6}$/.test(numero) || Number(numero)<1) notFound();
  const issue = await getRevista(Number(numero));
  if (!issue) notFound();
  return {issue:publicIssue(issue),numero};
}
export async function generateMetadata({params}:Props):Promise<Metadata> {
  const {issue}=await load(params);
  return {title:"Revista Semanal n.º "+issue.number+" | PÁGINA UM",description:issue.description || issuePeriod(issue),alternates:{canonical:issuePath(issue.number)}};
}
export default async function EditionPage({params}:Props) {
  const {issue,numero}=await load(params);
  if(numero!==issueId(issue.number)) redirect(issuePath(issue.number));
  return <>
    <Header section="Revistas" />
    <main className="mx-auto max-w-5xl px-4 py-8 md:py-12">
      <Link href="/revistas" className="text-sm font-semibold text-primary-dark hover:underline">‹ Arquivo de revistas</Link>
      <article className="mt-4 grid grid-cols-1 gap-6 border border-gray-200 bg-white p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-10 md:p-8">
        <a href={readIssuePath(issue.number,"edicao")} target="_blank" rel="noopener noreferrer" className="mx-auto block w-full max-w-[320px]" aria-label="Abrir PDF"><MagazineCover issue={issue} large /></a>
        <div className="flex min-w-0 flex-col justify-center">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-primary-dark">Revista Semanal · Edição digital n.º {issue.number}</p>
          <h1 className="mt-3 font-serif text-4xl font-bold leading-tight">{issue.headline || "Revista Semanal"}</h1>
          <p className="mt-3 font-semibold text-stone-700">{issuePeriod(issue)}</p>
          <p className="mt-4 leading-relaxed text-stone-700">{issue.description}</p>
          <p className="mt-4 text-sm text-stone-500">{[issue.pages ? issue.pages+" páginas" : "",issueSize(issue.bytes),"PDF de acesso livre"].filter(Boolean).join(" · ")}</p>
          <a href={readIssuePath(issue.number,"edicao")} target="_blank" rel="noopener noreferrer" className="mt-6 w-fit rounded bg-primary px-5 py-3 font-semibold text-white hover:bg-primary-dark">Abrir revista em PDF</a>
        </div>
      </article>
    </main>
    <PostFooter />
  </>;
}
