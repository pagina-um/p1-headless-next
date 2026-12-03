import Link from "next/link";
import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import {
  catalog,
  date,
  distinct,
  euros,
  excel,
  formatDate,
  href,
  indexed,
  method,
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
    <ProjectoShell slug={slug} nav={nav}>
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
        <ul>
          {distinct(indexed.map((r) => r.scope)).map((scope) => {
            const rows = indexed.filter((r) => r.scope === scope);
            return (
              <li key={scope}>
                <Link
                  href={href(catalog, { ambito: scope })}
                  className="underline"
                >
                  {scope}
                </Link>{" "}
                · {rows.length} contratos · {euros(sum(rows))}
              </li>
            );
          })}
        </ul>
        {method.map(([title, text]) => (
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
