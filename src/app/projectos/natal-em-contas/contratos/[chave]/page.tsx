import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import {
  catalog,
  edition,
  euros,
  formatDate,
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
        title: row.subject + " | Natal em Contas",
        alternates: { canonical: `${catalog}/${chave}` },
      }
    : {};
}

export default async function Page({ params, searchParams }: Props) {
  const { chave } = await params;
  const r = records.find((record) => record.routeKey === chave);
  if (!r) notFound();
  const query = await searchParams;
  const fields: [string, string | null][] = [
    ["Identificador", r.id],
    ["Celebração", formatDate(r.signed)],
    ["Publicação", formatDate(r.published)],
    ["Concelho", r.places.join(", ") || unknownPlace],
    ["Critério territorial", r.placeBasis],
    ["Entidade adjudicante", r.buyer],
    ["Adjudicatário", r.supplier || "Por apurar"],
    ["Procedimento", r.procedure],
    ["Temática", r.category],
    ["Âmbito", r.scope],
    ["Preço base", euros(r.basePrice)],
    ["CPV", r.cpv || "Por apurar"],
    ["Artistas e grupos", r.artists],
  ];
  return (
    <ProjectoShell slug={slug} nav={nav}>
      <p>
        <Link href={href(catalog, query)} className="inline-block py-1">
          Voltar à pesquisa
        </Link>
      </p>
      <div className="mt-5 max-w-3xl">
        <h2>{r.subject}</h2>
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
            {r.seasonBasis && <dd className="mt-2">{r.seasonBasis}</dd>}
          </div>
        )}
      </dl>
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
        {r.note && <p>{r.note}</p>}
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
