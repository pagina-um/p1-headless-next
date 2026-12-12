import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { MagazineCover } from "@/components/revistas/RevistaCard";
import { listRevistas } from "@/revistas/store";
import { issuePeriod, issuePath, issueSize, publicIssue, readIssuePath } from "@/revistas/model";
import Link from "next/link";
import type { Metadata } from "next";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Revistas digitais | PÁGINA UM",
  description: "Arquivo de acesso livre da Revista Semanal do PÁGINA UM.",
  alternates: { canonical: "/revistas" },
};

export default async function RevistasPage() {
  const issues = (await listRevistas()).map(publicIssue);
  const years = Array.from(new Set(issues.map(issue => issue.to.slice(0,4)))).sort().reverse();
  return <>
    <Header section="Revistas" />
    <main className="mx-auto max-w-7xl px-4 py-8 md:py-12">
      <div className="border-t-4 border-primary bg-white p-5 md:p-8">
        <p className="text-[11px] font-semibold uppercase tracking-widest text-primary-dark">PÁGINA UM · Edições digitais</p>
        <h1 className="mt-2 font-serif text-4xl font-bold md:text-6xl">Revista Semanal</h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-stone-700 md:text-lg">Uma semana de jornalismo independente, reunida numa revista. Consulte as edições, em formato PDF, com acesso livre.</p>
      </div>
      {years.map(year => <section key={year} className="mt-8">
        <h2 className="border-b border-stone-300 pb-2 font-serif text-2xl font-bold">{year}</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {issues.filter(issue => issue.to.startsWith(year)).map(issue => <article key={issue.number} className="flex min-w-0 flex-col rounded-md border border-gray-200 bg-white p-4 shadow-sm">
            <a href={readIssuePath(issue.number,"arquivo")} target="_blank" rel="noopener noreferrer" aria-label={"Ler edição n.º "+issue.number} className="mx-auto block w-44 max-w-full hover:opacity-90">
              <MagazineCover issue={issue} />
            </a>
            <div className="mt-4 flex flex-1 flex-col">
              <p className="text-[11px] uppercase tracking-wider text-primary-dark">Edição digital n.º {issue.number}</p>
              <h3 className="mt-1 font-serif text-2xl font-bold"><Link href={issuePath(issue.number)} className="hover:text-primary">{issue.headline || "Revista Semanal"}</Link></h3>
              <p className="mt-2 text-sm text-stone-600">{issuePeriod(issue)}</p>
              <p className="mt-2 text-sm text-stone-500">{[issue.pages ? issue.pages+" páginas" : "",issueSize(issue.bytes),"Acesso livre"].filter(Boolean).join(" · ")}</p>
              <div className="mt-auto flex flex-wrap items-center gap-3 pt-4">
                <a className="rounded bg-primary px-4 py-2 font-semibold text-white hover:bg-primary-dark" href={readIssuePath(issue.number,"arquivo")} target="_blank" rel="noopener noreferrer">Ler PDF</a>
                <Link className="text-sm text-primary-dark hover:underline" href={issuePath(issue.number)}>Ver edição</Link>
              </div>
            </div>
          </article>)}
        </div>
      </section>)}
    </main>
    <PostFooter />
  </>;
}
