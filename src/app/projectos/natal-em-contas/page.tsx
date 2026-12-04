import Image from "next/image";
import Link from "next/link";
import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import { projectoMetadata } from "@/projectos/registry";
import {
  base,
  catalog,
  date,
  distinct,
  euros,
  edition,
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
  const documented = sum(indexed, seasonAmount);
  const estimated = sum(indexed, seasonEstimate);
  const estimatedCount = indexed.filter(
    (r) => seasonEstimate(r) != null
  ).length;
  const metrics = [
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
      <Image
        src="/projectos/natal-em-contas/praca-em-festa.webp"
        alt="Ilustração de uma praça portuguesa com uma árvore de Natal iluminada e fogo-de-artifício sobre a torre do relógio."
        width={1600}
        height={595}
        sizes="(min-width: 1280px) 1248px, calc(100vw - 2rem)"
        priority
        className="mb-6 block aspect-[16/9] w-full rounded-md object-cover object-[60%_24%] sm:aspect-[3/1]"
      />
      <p>
        Levantamento até {formatDate(date)}. Os valores abrangem o Natal e a
        passagem de ano de {edition}. O apoio social é apresentado em separado.
      </p>
      <dl className="my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 rounded-md border border-gray-200 bg-white p-4">
          <dt className="text-sm text-stone-600">
            Total da quadra com estimativas
          </dt>
          <dd className="mt-1 whitespace-nowrap font-serif text-2xl font-bold tabular-nums">
            {euros(documented + estimated)}
          </dd>
          <dd className="mt-3 border-t border-gray-200 pt-2 text-sm text-stone-700">
            <span className="block">
              Valor documentado ·{" "}
              <strong className="whitespace-nowrap">{euros(documented)}</strong>
            </span>
            <span className="mt-1 block">
              Parcela estimada ·{" "}
              <strong className="whitespace-nowrap">{euros(estimated)}</strong>{" "}
              ({estimatedCount}{" "}
              {estimatedCount === 1
                ? "contrato plurianual"
                : "contratos plurianuais"}
              )
            </span>
            <Link
              href={base + "/metodo#reparticoes"}
              className="mt-1 inline-block py-1 underline"
            >
              Ver os cálculos por contrato
            </Link>
          </dd>
        </div>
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
