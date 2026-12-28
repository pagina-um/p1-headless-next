import { titulo } from "../editorial";
import { ContractSummary } from "../_components/ContractSummary";
import Link from "next/link";
import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import {
  allocationLabels,
  mean,
  records,
  catalog,
  date,
  distinct,
  euros,
  excel,
  formatDate,
  href,
  indexed,
  method,
  headerImage,
  nav,
  pending,
  slug,
  sum,
} from "../archive";

export const metadata = { title: "Metodologia e fontes | Natal em Contas" };
function SourceText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(https?:\/\/[^\s|]+)/g).map((part, i) =>
        /^https?:\/\//i.test(part) ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all"
          >
            {part}
          </a>
        ) : (
          part
        )
      )}
    </>
  );
}
export default function Page() {
  return (
    <ProjectoShell slug={slug} nav={nav} headerImage={headerImage}>
      <div className="max-w-3xl">
        <h2>Metodologia e fontes</h2>
        <p>
          Dados de {formatDate(date)}. O levantamento reúne {indexed.length}{" "}
          contratos indexados e {pending.length} registos por validar. A
          cobertura é parcial. Os valores referem-se a contratação identificada.
        </p>
        <p>
          <Link href={href(catalog, { documentos: "1" })}>
            Consultar fichas com contrato ou caderno de encargos
          </Link>{" "}
          ·{" "}
          <a href={excel} download>
            Descarregar o Excel
          </a>
        </p>
        <h3 className="mt-8">Valores globais por âmbito</h3>
        <ul role="list" className="list-none p-0">
          {distinct(indexed.map((r) => r.scope)).map((scope) => {
            const rows = indexed.filter((r) => r.scope === scope);
            return (
              <li key={scope}>
                <ContractSummary
                  name={scope}
                  count={rows.length}
                  amount={sum(rows)}
                  href={href(catalog, { ambito: scope })}
                />
              </li>
            );
          })}
        </ul>
        <section id="reparticoes" className="mt-8">
          <h3>Repartições verificadas por contrato</h3>
          <p>{method[method.length - 1][1]}</p>
          <ul className="divide-y divide-stone-200">
            {records
              .filter((r) => r.allocation != null)
              .map((r) => (
                <li key={r.key} className="py-2">
                  <Link
                    href={catalog + "/" + r.routeKey}
                    className="inline-block py-1 underline"
                  >
                    {titulo(r.subject)}
                  </Link>
                  <span className="block">
                    {allocationLabels[r.allocation!.kind]}
                    {mean(r.allocation) != null &&
                      ` · ${euros(r.allocation!.base)} ÷ ${r.allocation!.editions} = ${euros(mean(r.allocation))}`}
                    {r.allocation!.kind === "exact" &&
                      ` · ${euros(r.allocation!.documented)}`}
                  </span>
                </li>
              ))}
          </ul>
        </section>
        {method.slice(0, -1).map(([title, text]) => (
          <section key={title} className="mt-5">
            <h3>{title}</h3>
            <p className="break-words">
              <SourceText text={text} />
            </p>
          </section>
        ))}
      </div>
    </ProjectoShell>
  );
}
