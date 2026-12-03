import Link from "next/link";
import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import { projectoMetadata } from "@/projectos/registry";
import {
  base,
  catalog,
  date,
  distinct,
  euros,
  excel,
  formatDate,
  href,
  indexed,
  nav,
  pending,
  rankingByTown,
  seasonAmount,
  seasonEstimate,
  slug,
  sorted,
  sum,
  values,
  type Query,
} from "./archive";

export const metadata = projectoMetadata(slug);

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const params = await searchParams;
  const scopes = distinct(indexed.map((r) => r.scope));
  const choice = values(params, "ambito")[0] || "Quadra";
  const scope =
    choice === "todos" || scopes.includes(choice) ? choice : "Quadra";
  const categoryRows = indexed.filter(
    (r) => scope === "todos" || r.scope === scope
  );
  const categories = distinct(categoryRows.map((r) => r.category))
    .map((name) => ({
      name,
      amount: sum(categoryRows.filter((r) => r.category === name)),
    }))
    .sort((a, b) => b.amount - a.amount);
  const top = sorted(
    indexed.filter((r) => r.scope === "Quadra" && r.amount != null),
    "valor"
  ).slice(0, 10);
  const metrics = [
    [
      "Valor documentado da quadra",
      euros(sum(indexed, seasonAmount)),
      `${base}/metodo`,
    ],
    ["Contratos indexados", indexed.length, catalog],
    [
      "Concelhos representados",
      distinct(indexed.flatMap((r) => r.places)).length,
      `${base}#por-concelho`,
    ],
    [
      "Registos por validar",
      pending.length,
      href(catalog, { grupo: "pistas" }),
    ],
  ] as const;
  return (
    <ProjectoShell slug={slug} nav={nav}>
      <p>
        Levantamento até {formatDate(date)}. O valor atribuído à quadra soma os
        contratos exclusivos e as parcelas documentadas de contratos mistos. O
        apoio social é apresentado em separado.
      </p>
      <dl className="my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map(([label, value, url]) => (
          <div
            key={label}
            className="min-w-0 rounded-md border border-gray-200 bg-white p-4"
          >
            <dt className="text-sm text-stone-600">{label}</dt>
            <dd className="mt-1 break-words font-serif text-2xl font-bold">
              <Link href={url}>{value}</Link>
            </dd>
          </div>
        ))}
      </dl>
      <p>
        As médias de {indexed.filter((r) => seasonEstimate(r) != null).length}{" "}
        contratos plurianuais acrescentam{" "}
        <strong>{euros(sum(indexed, seasonEstimate))}</strong> ao valor
        documentado. O total com estimativas é de{" "}
        <strong>
          {euros(sum(indexed, seasonAmount) + sum(indexed, seasonEstimate))}
        </strong>
        .{" "}
        <Link
          href={base + "/metodo#reparticoes"}
          className="inline-block py-1 underline"
        >
          Ver os cálculos por contrato
        </Link>
        .
      </p>
      <p>
        <Link href={catalog}>Pesquisar contratos</Link> ·{" "}
        <Link href={href(catalog, { ano: "anteriores" })}>
          Contratos de anos anteriores
        </Link>{" "}
        ·{" "}
        <a href={excel} download>
          Descarregar o Excel
        </a>
      </p>
      <section className="my-10" aria-labelledby="categorias">
        <h2 id="categorias">Valor por categoria</h2>
        <nav
          className="my-3 flex flex-wrap gap-2"
          aria-label="Âmbito dos valores por categoria"
        >
          {["Quadra", ...scopes.filter((s) => s !== "Quadra"), "todos"].map(
            (s) => (
              <Link
                key={s}
                href={href(base, { ambito: s }) + "#categorias"}
                aria-current={scope === s ? "true" : undefined}
                className={`rounded border px-3 py-1.5 ${scope === s ? "border-stone-800 bg-stone-800 text-white" : "border-gray-300 bg-white"}`}
              >
                {s === "todos" ? "Todos os âmbitos" : s}
              </Link>
            )
          )}
        </nav>
        <p>
          {categoryRows.length} contratos · {euros(sum(categoryRows))} de valor
          global.
        </p>
        <dl className="mt-3 grid gap-x-8 sm:grid-cols-2">
          {categories.map((c) => (
            <div
              key={c.name}
              className="flex flex-wrap justify-between gap-2 border-b border-gray-200 py-2"
            >
              <dt>
                <Link
                  className="underline"
                  href={href(catalog, {
                    ambito: scope === "todos" ? undefined : scope,
                    categoria: c.name,
                    ordem: "valor",
                  })}
                >
                  {c.name}
                </Link>
              </dt>
              <dd className="font-semibold tabular-nums">{euros(c.amount)}</dd>
            </div>
          ))}
        </dl>
      </section>
      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2>Os dez maiores contratos da quadra</h2>
          <p>Contratos exclusivos da quadra, por ordem decrescente de valor.</p>
          <ol>
            {top.map((r) => (
              <li key={r.key} className="border-b border-gray-200 py-2">
                <Link
                  className="inline-block py-1 font-semibold underline"
                  href={`${catalog}/${r.routeKey}`}
                >
                  {r.places.join(" e ") || r.buyer} · {euros(r.amount)}
                </Link>
                <span className="block text-sm text-stone-600">
                  {r.category} · {r.subject}
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section id="por-concelho">
          <h2>Os dez concelhos com maior valor contratado</h2>
          <p>
            Soma dos contratos exclusivos da quadra, em todas as categorias, com
            valor conhecido e um único concelho identificado.
          </p>
          <ol>
            {rankingByTown().map((g) => (
              <li key={g.name} className="border-b border-gray-200 py-2">
                <Link
                  className="inline-block py-1 font-semibold underline"
                  href={href(catalog, {
                    concelho: g.name,
                    ambito: "Quadra",
                    ordem: "valor",
                    agregado: "1",
                  })}
                >
                  {g.name} · {euros(g.amount)}
                </Link>
                <span className="block text-sm text-stone-600">
                  {g.count} {g.count === 1 ? "contrato" : "contratos"}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </ProjectoShell>
  );
}
