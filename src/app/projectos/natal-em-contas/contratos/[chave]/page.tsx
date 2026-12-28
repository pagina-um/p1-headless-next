import { titulo, entidade } from "../../editorial";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import {
  originalContract,
  allocationLabels,
  mean,
  catalog,
  directory,
  edition,
  euros,
  formatDate,
  headerImage,
  href,
  labelledSources,
  nav,
  records,
  slug,
  unknownPlace,
  type Query,
} from "../../archive";

type Props = {
  params: Promise<{ chave: string }>;
  searchParams: Promise<Query>;
};
export async function generateMetadata({ params }: Props) {
  const { chave } = await params;
  const row = records.find((r) => r.routeKey === chave);
  return row
    ? {
        title: titulo(row.subject) + " | Natal em Contas",
        alternates: { canonical: `${catalog}/${chave}` },
      }
    : {};
}

export default async function Page({ params, searchParams }: Props) {
  const { chave } = await params;
  if (chave === "indexado-15906642")
    permanentRedirect(`${catalog}/indexado-16049981`);
  if (chave === "pista-23482-2026")
    permanentRedirect(`${catalog}/indexado-16069374`);
  const r = records.find((record) => record.routeKey === chave);
  if (!r) notFound();
  const query = await searchParams;
  const fields: [string, string | null][] = [
    ["Identificador", r.id],
    ["Tipo de entidade adjudicante", r.parties.types.join(" • ")],
    ["Município da entidade", r.parties.towns.join(" • ") || null],
    [
      "Freguesia adjudicante",
      r.parties.parishIds
        .map((id) => directory.profiles.get(id)?.parish)
        .join(" • ") || null,
    ],
    ["Celebração", formatDate(r.signed)],
    ["Publicação", formatDate(r.published)],
    ["Local de execução (município)", r.places.join(", ") || unknownPlace],
    ["Critério territorial", r.placeBasis],
    ["Entidade adjudicante", r.parties.buyerIds.map(id=>directory.names.get(id)).join(" • ") || entidade(r.buyer)],
    ["Adjudicatário", r.parties.supplierIds.map(id=>directory.names.get(id)).join(" • ") || "Por identificar"],
    ["Procedimento", r.procedure],
    ["Temática", r.category],
    ["Âmbito", r.scope],
    ["Preço base", euros(r.basePrice)],
    ["CPV", r.cpv || "Por apurar"],
    ["Artistas e grupos", r.artists],
  ];
  return (
    <ProjectoShell slug={slug} nav={nav} headerImage={headerImage}>
      <p>
        <Link href={href(catalog, query)} className="inline-block py-1">
          Voltar à pesquisa
        </Link>
      </p>
      <div className="mt-5 max-w-3xl">
        <h2>{titulo(r.subject)}</h2>
        <details className="my-3 text-sm text-stone-700">
          <summary className="cursor-pointer">Consultar a redacção original do registo</summary>
          <p>{originalContract(r.id)?.subject}</p>
          <p>{r.buyer} • {r.supplier || "Por identificar"}</p>
        </details>
        <p>
          {r.state}
          {r.group === "pista" ? " · Fora dos totais contratuais" : ""}
        </p>
      </div>
      <dl className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-gray-200 bg-white p-4">
          <dt>
            {r.group === "indexado"
              ? "Valor contratual global"
              : "Valor indicado na fonte"}
          </dt>
          <dd className="mt-1 font-serif text-2xl font-bold">
            {euros(r.amount)}
          </dd>
        </div>
        {r.scope === "Misto/plurianual" && (
          <div className="rounded-md border border-gray-200 bg-white p-4">
            <dt>Parcela apurada para {edition}</dt>
            <dd className="mt-1 font-serif text-2xl font-bold">
              {euros(r.seasonAmount)}
            </dd>
            {r.seasonBasis && r.allocation?.kind !== "season" && (
              <dd className="mt-2">{r.seasonBasis}</dd>
            )}
          </div>
        )}
      </dl>
      {r.allocation && r.allocation.kind !== "exact" && (
        <section className="mt-6 max-w-3xl border-l-4 border-stone-300 px-4">
          <h3>{allocationLabels[r.allocation.kind]}</h3>
          {mean(r.allocation) != null && (
            <p>
              <strong>
                {euros(r.allocation.base)} ÷ {r.allocation.editions} ={" "}
                {euros(mean(r.allocation))}
              </strong>
            </p>
          )}
          <p>{r.allocation.note}</p>
        </section>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        {r.parties.buyerIds.map((id) => (
          <Link
            className="underline"
            key={"b" + id}
            href={href(catalog, { adjudicante: id })}
          >
            Contratos de {directory.names.get(id)} como adjudicante
          </Link>
        ))}
        {r.parties.supplierIds.map((id) => (
          <Link
            className="underline"
            key={"s" + id}
            href={href(catalog, { adjudicatario: id })}
          >
            Contratos de {directory.names.get(id)} como adjudicatário
          </Link>
        ))}
      </div>
      <dl className="mt-6 max-w-3xl divide-y divide-gray-200">
        {fields
          .filter(([, v]) => v)
          .map(([label, v]) => (
            <div key={label} className="grid gap-1 py-2 sm:grid-cols-3">
              <dt className="text-stone-600">{label}</dt>
              <dd className="min-w-0 break-words font-medium sm:col-span-2">
                {v}
              </dd>
            </div>
          ))}
      </dl>
      <section className="mt-8 max-w-3xl">
        <h3>Documentos e fontes</h3>
        {r.evidence && (
          <p>
            <strong>{r.evidence}</strong>
          </p>
        )}
        {r.note && r.note !== r.allocation?.note && <p>{r.note}</p>}
        {r.locator && <p>{r.locator}</p>}
        <ul>
          {labelledSources(r).map((s) => (
            <li key={s.href}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-dark underline"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </ProjectoShell>
  );
}
