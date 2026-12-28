import { MapaNatal } from "./_components/MapaNatal";
import { ContractSummary } from "./_components/ContractSummary";
import Link from "next/link";
import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import { buyerKind, entityStats, supplierRanking, tally } from "./parties";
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
  headerImage,
  nav,
  pending,
  rankingByTown,
  directory,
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
    .map((name) => {
      const rows = categoryRows.filter((r) => r.category === name);
      return { name, count: rows.length, amount: sum(rows) };
    })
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
  const counts = entityStats(indexed);
  const basis =
    values(params, "valortop")[0] === "global" ? "global" : "documentado";
  const suppliers = supplierRanking(indexed, directory, basis);
  const byType = tally(indexed, buyerKind, "global");
  const documentedByType = new Map(
    tally(indexed, buyerKind).map((g) => [g.key, g.amount])
  );
  const territorial = values(params, "mapa")[0] === "territorio";
  const local = tally(indexed, (r) => r.parties.singleTown).slice(0, 10);
  const metrics = [
    ["Entidades adjudicantes", counts.buyers, catalog],
    [
      "Adjudicatários identificados",
      counts.suppliers,
      base + "#adjudicatarios",
    ],
    ["Contratos indexados", indexed.length, catalog],
    [
      "Municípios de execução",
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
    <ProjectoShell slug={slug} nav={nav} headerImage={headerImage}>
      <p>
        Levantamento até {formatDate(date)}. Os valores abrangem o Natal e a
        passagem de ano de {edition}. O apoio social é apresentado em separado.
      </p>
      <dl className="my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
        <a href="#mapa">Mapa por concelho</a> ·{" "}
        <Link href={catalog}>Pesquisar contratos</Link> ·{" "}
        <Link href={href(catalog, { ano: "anteriores" })}>
          Contratos de anos anteriores
        </Link>{" "}
        ·{" "}
        <a href={excel} download>
          Descarregar o Excel
        </a>
      </p>
      <MapaNatal initial={values(params,"perfil")[0] || "Lisboa"} />
      <section id="adjudicatarios" className="my-10">
        <h2>Os 20 adjudicatários com maior valor contratado</h2>
        <p>
          Consulte quem recebeu os contratos e quantos contribuíram para o valor
          de cada adjudicatário.
        </p>
        <nav
          className="my-3 flex flex-wrap gap-2"
          aria-label="Valor do ranking de adjudicatários"
        >
          {(
            [
              ["documentado", "Valor documentado da quadra"],
              ["global", "Valor global dos contratos"],
            ] as const
          ).map(([v, label]) => (
            <Link
              className={
                basis === v
                  ? "rounded bg-stone-800 px-3 py-2 text-white"
                  : "rounded border px-3 py-2"
              }
              key={v}
              aria-current={basis === v ? "true" : undefined}
              href={href(base, { ...params, valortop: v }) + "#adjudicatarios"}
            >
              {label}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-stone-600">
          {basis === "global"
            ? "Inclui o preço integral dos contratos mistos e plurianuais e o apoio social."
            : "Soma os contratos exclusivos e as parcelas documentadas da edição. As médias estimadas e o apoio social ficam fora deste ranking."}{" "}
          Os valores referem-se à contratação, antes da verificação dos
          pagamentos.
        </p>
        <ol role="list" className="my-4 list-none p-0">
          {suppliers.map((g, i) => (
            <li key={g.key}>
              <ContractSummary
                rank={i + 1}
                name={g.name}
                count={g.count}
                amount={g.amount}
                href={href(catalog, {
                  adjudicatario: g.key,
                  valor: basis === "documentado" ? "documentado" : undefined,
                  unico: "1",
                  ordem: "valor",
                })}
              />
            </li>
          ))}
        </ol>
      </section>
      <section className="my-10" id="entidades-publicas">
        <h2>Quem adjudica os contratos?</h2>
        <p>
          Contratos indexados por tipo de entidade adjudicante e valor
          documentado para a quadra.
        </p>
        <ul role="list" className="list-none p-0">
          {byType
            .sort(
              (a, b) =>
                (documentedByType.get(b.key) ?? 0) -
                (documentedByType.get(a.key) ?? 0)
            )
            .map((g) => (
              <li key={g.key}>
                <ContractSummary
                  name={g.key}
                  amount={documentedByType.get(g.key) ?? 0}
                  count={g.count}
                  href={href(catalog, { grupotipo: g.key, ordem: "valor" })}
                />
              </li>
            ))}
        </ul>
      </section>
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
                href={href(base, { ...params, ambito: s }) + "#categorias"}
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
        <ul role="list" className="mt-3 grid list-none gap-x-8 p-0 sm:grid-cols-2">
          {categories.map((c) => (
            <li key={c.name} className="min-w-0">
              <ContractSummary
                name={c.name}
                count={c.count}
                amount={c.amount}
                href={href(catalog, {
                  ambito: scope === "todos" ? undefined : scope,
                  categoria: c.name,
                  ordem: "valor",
                })}
              />
            </li>
          ))}
        </ul>
      </section>
      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2>Os dez maiores contratos da quadra</h2>
          <p>Contratos exclusivos da quadra, por ordem decrescente de valor.</p>
          <ol role="list" className="list-none p-0">
            {top.map((r, i) => (
              <li key={r.key}>
                <ContractSummary
                  rank={i + 1}
                  name={r.places.join(" e ") || r.buyer}
                  amount={r.amount}
                  detail={`${r.category} · ${r.subject}`}
                  href={`${catalog}/${r.routeKey}`}
                />
              </li>
            ))}
          </ol>
        </section>
        <section id="por-concelho">
          <h2>Os dez municípios com maior valor contratado</h2>
          <nav
            aria-label="Critério de agregação"
            className="my-2 flex flex-wrap gap-4"
          >
            <Link
              aria-current={!territorial ? "true" : undefined}
              className="underline"
              href={
                href(base, { ...params, mapa: "autarquia" }) + "#por-concelho"
              }
            >
              Por entidade local
            </Link>
            <Link
              aria-current={territorial ? "true" : undefined}
              className="underline"
              href={
                href(base, { ...params, mapa: "territorio" }) + "#por-concelho"
              }
            >
              Por local de execução
            </Link>
          </nav>
          {territorial ? (
            <>
              {" "}
              <p>
                Soma dos contratos exclusivos da quadra, em todas as categorias,
                com valor conhecido e um único concelho identificado.
              </p>
              <ol role="list" className="list-none p-0">
                {rankingByTown().map((g, i) => (
                  <li key={g.name}>
                    <ContractSummary
                      rank={i + 1}
                      name={g.name}
                      count={g.count}
                      amount={g.amount}
                      href={href(catalog, {
                        concelho: g.name,
                        ambito: "Quadra",
                        ordem: "valor",
                        agregado: "1",
                      })}
                    />
                  </li>
                ))}
              </ol>
            </>
          ) : (
            <>
              <p>
                Soma do valor documentado contratado pelo município, pelas suas
                freguesias e pelas entidades do sector local com vínculo a um
                único município.
              </p>
              <ol role="list" className="list-none p-0">
                {local.map((g, i) => (
                  <li key={g.key}>
                    <ContractSummary
                      rank={i + 1}
                      name={g.key}
                      count={g.count}
                      amount={g.amount}
                      href={href(catalog, {
                        municipio: g.key,
                        autarquico: "1",
                        valor: "documentado",
                        ordem: "valor",
                      })}
                    />
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>
      </div>
    </ProjectoShell>
  );
}
