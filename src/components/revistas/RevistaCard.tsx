import { culturaReadPath } from "@/revistas/cultura";
import Image from "next/image";
import Link from "next/link";
import { BookOpen, ArrowUpRight } from "lucide-react";
import {
  issuePeriod,
  issueSize,
  readIssuePath,
  type Revista,
} from "@/revistas/model";

export function MagazineCover({
  issue,
  large = false,
  cultura = false,
}: {
  issue: Revista;
  large?: boolean;
  cultura?: boolean;
}) {
  return (
    <Image
      src={issue.coverUrl || "/icon.png"}
      alt={
        (cultura
          ? "Capa do Suplemento Cultura, edição n.º "
          : "Capa da Revista Semanal, edição n.º ") + issue.number
      }
      width={large ? 440 : 180}
      height={large ? 622 : 255}
      unoptimized
      className="block h-auto w-full object-contain border border-stone-200 shadow-sm bg-white"
    />
  );
}
export function RevistaCard({
  issue,
  isAdmin = false,
  cultura = false,
  archive = false,
}: {
  issue: Revista;
  isAdmin?: boolean;
  cultura?: boolean;
  archive?: boolean;
}) {
  const body = (
    <div className="flex items-center gap-3 p-3 sm:p-4 min-w-0 flex-wrap">
      <div className="shrink-0 w-[92px] max-w-[37%] sm:w-[112px]">
        <MagazineCover issue={issue} cultura={cultura} />
      </div>
      <div className="min-w-[110px] flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-primary-dark">
          Edição digital n.º {issue.number}
        </p>
        <h2 className="mt-1 font-serif text-lg leading-tight font-bold text-stone-900">
          {cultura ? "Suplemento Cultura" : "Revista Semanal"}
        </h2>
        <p className="mt-1 text-xs leading-snug text-stone-600">
          {cultura
            ? issuePeriod(issue).replace(/^\d+ a /, "")
            : issuePeriod(issue)}
        </p>
        <p className="mt-2 text-sm leading-tight font-semibold text-stone-900">
          {issue.headline}
        </p>
        {archive && (
          <p className="mt-2 text-sm text-stone-700">{issue.description}</p>
        )}
        <p className="mt-2 text-[11px] text-stone-500">
          Acesso livre{issue.pages ? " · " + issue.pages + " páginas" : ""}
          {issue.bytes ? " · " + issueSize(issue.bytes) : ""}
        </p>
        <span className="mt-2 inline-flex items-center gap-1 text-sm font-bold text-primary-dark">
          <BookOpen size={16} /> {cultura ? "Ler suplemento" : "Ler revista"}{" "}
          <ArrowUpRight size={13} />
        </span>
      </div>
    </div>
  );
  return (
    <div className="h-full min-w-0 border border-[#d9d3cb] border-t-4 border-t-primary rounded-md bg-[#f3f1ed] shadow-sm overflow-hidden flex flex-col justify-center">
      {isAdmin ? (
        body
      ) : (
        <a
          className="block hover:bg-[#eae6e0] focus-visible:outline focus-visible:outline-primary transition-colors"
          href={
            cultura
              ? culturaReadPath(issue.number, archive ? "arquivo" : "homepage")
              : readIssuePath(issue.number, "homepage")
          }
          target="_blank"
          rel="noopener noreferrer"
          aria-label={
            (cultura ? "Ler Suplemento Cultura n.º " : "Ler edição n.º ") +
            issue.number +
            " em PDF"
          }
        >
          {body}
        </a>
      )}
      {!archive && (
        <div className="border-t border-[#d9d3cb] bg-[#ebe7e1] px-3 py-2 text-xs text-stone-600">
          {cultura ? (
            isAdmin ? (
              "Arquivo do suplemento"
            ) : (
              <Link
                className="hover:text-primary hover:underline"
                href="/cultura/revistas"
              >
                Arquivo do suplemento
              </Link>
            )
          ) : isAdmin ? (
            "Arquivo das revistas"
          ) : (
            <Link
              className="hover:text-primary hover:underline"
              href="/revistas"
            >
              Arquivo das revistas
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
