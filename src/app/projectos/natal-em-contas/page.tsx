import { titulo, entidade } from "./editorial";
import { MapaAnterior } from "./_components/MapaAnterior";
import { redirect } from "next/navigation";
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
  const perfil = values(params, "perfil")[0];
  if (perfil) redirect(href(base + "/mapas", { perfil }) + "#mapa");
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
    ["Contratos indexados", indexed.length, catalog],
    ["Municípios de execução", distinct(indexed.flatMap(r => r.places)).length, base + "#por-concelho"],
    ["Entidades adjudicantes", counts.buyers, base + "#entidades-publicas"],
    ["Adjudicatários identificados", counts.suppliers, base + "#adjudicatarios"],
  ] as const;
  const total = documented + estimated;
  const share = total ? documented / total * 100 : 0;
  return (
    <ProjectoShell slug={slug} nav={nav} headerImage={headerImage}>
      <MapaAnterior destino={base + "/mapas#mapa"} />
      <section aria-label="Síntese da quadra" className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="grid lg:grid-cols-2">
          <div className="bg-[#11384b] p-5 text-white sm:p-7">
            <div className="text-xs font-bold uppercase tracking-widest text-[#c2e1ea]">Natal e passagem de ano · {edition}</div>
            <div className="mt-3 text-sm">Total da quadra, incluindo estimativas</div>
            <div className="mt-1 font-serif text-[clamp(1.6rem,4vw,2.8rem)] font-bold leading-tight tabular-nums">{euros(total)}</div>
            <div className="my-4 flex h-2 overflow-hidden rounded-full bg-[#f1c475]" aria-hidden="true">
              <div className="bg-[#78d4c6]" style={{width:share+"%"}} />
            </div>
            {([["Documentado",documented,"#78d4c6"],["Estimado",estimated,"#f1c475"]] as const).map(([label,amount,color])=>(
              <div key={label} className="mt-2 flex flex-wrap items-center justify-between gap-1 text-sm">
                <span><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{backgroundColor:color}} />{label}</span>
                <span className="font-bold tabular-nums">{euros(amount)}</span>
              </div>
            ))}
            <Link href={base+"/metodo#reparticoes"} className="mt-4 inline-block text-sm !text-white underline">Cálculos dos {estimatedCount} contratos plurianuais</Link>
          </div>
          <div className="grid grid-cols-2 gap-px bg-slate-200">
            {metrics.map(([label,value,url])=>(
              <Link key={label} href={url} className="flex min-w-0 flex-col justify-center bg-white p-4 !text-[#12394d] !no-underline hover:bg-sky-50 sm:p-6">
                <span className="font-serif text-3xl font-bold tabular-nums">{value.toLocaleString("fr-FR")}</span>
                <span className="mt-1 text-sm [overflow-wrap:anywhere]">{label} ↗</span>
              </Link>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-slate-200 px-5 py-3 text-sm text-slate-600">
          <span>Até {formatDate(date)} · Apoio social contabilizado à parte</span>
          <Link href={href(catalog,{grupo:"pistas"})}>{pending.length} registos por validar</Link>
        </div>
      </section>
      <div className="my-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <Link className="rounded bg-[#145675] px-4 py-2 font-semibold !text-white !no-underline" href={catalog}>Pesquisar contratos →</Link>
        <Link href={href(catalog,{ano:"anteriores"})}>Contratos de anos anteriores</Link>
        <a href={excel} download>Descarregar o Excel</a>
      </div>
      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <h2>Os dez maiores contratos da quadra</h2>
          <p>Contratos exclusivos da quadra, por ordem decrescente de valor.</p>
          <ol role="list" className="list-none p-0">
            {top.map((r, i) => (
              <li key={r.key} style={{ display: "block" }}>
                <ContractSummary
                  rank={i + 1}
                  name={r.places.join(" e ") || entidade(r.buyer)}
                  amount={r.amount}
                  detail={`${r.category} · ${titulo(r.subject)}`}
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
                  <li key={g.name} style={{ display: "block" }}>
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
                  <li key={g.key} style={{ display: "block" }}>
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
            <li key={g.key} style={{ display: "block" }}>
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
    </ProjectoShell>
  );
}
