import Image from "next/image";
import Link from "next/link";
import { BookOpen, ArrowUpRight } from "lucide-react";
import { issuePeriod, issueSize, type Revista } from "@/revistas/model";

export function MagazineCover({issue,large=false}:{issue:Revista;large?:boolean}) {
  return <Image src={issue.coverUrl || "/icon.png"} alt={"Capa da Revista Semanal, edição n.º "+issue.number}
    width={large?440:180} height={large?622:255} unoptimized
    className="block h-auto w-full object-contain border border-stone-200 shadow-sm bg-white" />;
}
export function RevistaCard({issue,isAdmin=false}:{issue:Revista;isAdmin?:boolean}) {
  const body=<div className="flex items-center gap-3 p-3 sm:p-4 min-w-0 flex-wrap">
    <div className="shrink-0 w-[92px] max-w-[37%] sm:w-[112px]"><MagazineCover issue={issue}/></div>
    <div className="min-w-[110px] flex-1">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-primary-dark">Edição digital n.º {issue.number}</p>
      <h2 className="mt-1 font-serif text-lg leading-tight font-bold text-stone-900">Revista Semanal</h2>
      <p className="mt-1 text-xs leading-snug text-stone-600">{issuePeriod(issue)}</p>
      <p className="mt-2 text-sm leading-tight font-semibold text-stone-900">{issue.headline}</p>
      <p className="mt-2 text-[11px] text-stone-500">Acesso livre{issue.pages?" · "+issue.pages+" páginas":""}{issue.bytes?" · "+issueSize(issue.bytes):""}</p>
      <span className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-primary-dark"><BookOpen size={16}/> Ler revista <ArrowUpRight size={13}/></span>
    </div>
  </div>;
  return <div className="h-full min-w-0 border border-gray-200 border-t-4 border-t-primary rounded-md bg-gradient-to-br from-white to-stone-50 shadow-sm overflow-hidden flex flex-col justify-center">
    {isAdmin ? body : <a className="block hover:bg-stone-100/70 focus-visible:outline focus-visible:outline-primary transition-colors" href={issue.pdfUrl} target="_blank" rel="noopener noreferrer" aria-label={"Ler edição n.º "+issue.number+" em PDF"}>{body}</a>}
    <div className="border-t border-gray-200 px-3 py-2 text-xs text-stone-600">
      {isAdmin ? "Arquivo das revistas" : <Link className="hover:text-primary hover:underline" href="/revistas">Arquivo das revistas</Link>}
    </div>
  </div>;
}
