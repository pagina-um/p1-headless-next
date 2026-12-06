import Form from "next/form";
import Link from "next/link";
import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import {
  catalog,
  date,
  distinct,
  edition,
  euros,
  excel,
  formatDate,
  href,
  headerImage,
  nav,
  places,
  directory,
  partyOptions,
  records,
  selectRows,
  seasonAmount,
  seasonEstimate,
  slug,
  sorted,
  sum,
  values,
  type Query,
} from "../archive";
import { entityStats } from "../parties";
import { MethodNote } from "../_components/MethodNote";
import { Facet } from "../_components/Facet.client";

export const metadata = { title: "Pesquisar contratos | Natal em Contas" };
const inputClass =
  "mt-1 w-full min-w-0 rounded border border-gray-300 bg-white px-3 py-2";
function Choice({
  name,
  label,
  current,
  options,
}: {
  name: string;
  label: string;
  current: string;
  options: string[][];
}) {
  return (
    <label className="min-w-0">
      {label}
      <select name={name} defaultValue={current} className={inputClass}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const query = await searchParams;
  const group = values(query, "grupo")[0] === "pistas" ? "pista" : "indexado";
  const matches = selectRows(query),
    rows = sorted(
      matches.filter((r) => r.group === group),
      values(query, "ordem")[0]
    );
  const stats = entityStats(rows);
  const last = Math.max(1, Math.ceil(rows.length / 12));
  const page = Math.min(
    last,
    Math.max(1, parseInt(values(query, "pagina")[0] || "1", 10) || 1)
  );
  const any = (name: string) => values(query, name)[0] || "";
  const years = distinct(
    records.flatMap((r) => (r.signed ? [r.signed.slice(0, 4)] : []))
  ).reverse();
  const apportioned = rows.filter((r) => seasonAmount(r) != null);
  const estimates = rows.filter((r) => seasonEstimate(r) != null);
  return (
    <ProjectoShell slug={slug} nav={nav} headerImage={headerImage}>
      <h2>Pesquisar contratos</h2>
      <p>
        Cruze o município ou a freguesia com a entidade que adjudica, o
        adjudicatário, o procedimento e a temática. O filtro de local de
        execução indica onde decorre a prestação. Dados de {formatDate(date)}.
      </p>
      <MethodNote />
      <Form
        action={catalog}
        key={href(catalog, query)}
        className="rounded-md border border-gray-200 bg-white p-4"
      >
        <label className="block font-semibold">
          Pesquisa por texto
          <input
            type="search"
            name="q"
            defaultValue={any("q")}
            className={inputClass}
            placeholder="Artista, entidade, objecto ou identificador"
          />
        </label>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {(
            [
              ["municipio", "Município da entidade"],
              ["freguesia", "Freguesia adjudicante"],
              ["tipo", "Tipo de entidade adjudicante"],
              ["adjudicante", "Entidade adjudicante"],
              ["adjudicatario", "Adjudicatário"],
            ] as const
          ).map(([name, label]) => (
            <Facet
              key={name}
              name={name}
              label={label}
              options={partyOptions[name]}
              selected={values(query, name)}
              searchable
            />
          ))}
          <Facet
            name="concelho"
            label="Local de execução (município)"
            options={places}
            selected={values(query, "concelho")}
            searchable
          />
          <Facet
            name="procedimento"
            label="Procedimento"
            options={distinct(records.map((r) => r.procedure))}
            selected={values(query, "procedimento")}
          />
          <Facet
            name="categoria"
            label="Temática"
            options={distinct(records.map((r) => r.category))}
            selected={values(query, "categoria")}
          />
          <Choice
            name="ambito"
            label="Âmbito"
            current={any("ambito")}
            options={[
              ["", "Todos os âmbitos"],
              ...distinct(records.map((r) => r.scope)).map((s) => [s, s]),
            ]}
          />
          <Choice
            name="ano"
            label="Ano de celebração"
            current={any("ano")}
            options={[
              ["", "Todos os anos"],
              ["anteriores", "Antes de " + edition.slice(0, 4)],
              ...years.map((y) => [y, y]),
            ]}
          />
          <Choice
            name="ordem"
            label="Ordenar por"
            current={any("ordem")}
            options={[
              ["", "Publicação mais recente"],
              ["valor", "Maior valor"],
              ["menor", "Menor valor"],
              ["entidade", "Entidade (A–Z)"],
            ]}
          />
        </div>
        <div className="mt-4">
          <Choice
            name="valor"
            label="Contratos a considerar"
            current={any("valor")}
            options={[
              ["", "Todos os contratos"],
              ["documentado", "Com valor documentado da quadra"],
            ]}
          />
        </div>
        {any("unico") === "1" && (
          <label className="mt-3 block">
            <input type="checkbox" name="unico" value="1" defaultChecked />{" "}
            Adjudicatário único identificado
          </label>
        )}
        {any("autarquico") === "1" && (
          <label className="mt-3 block">
            <input type="checkbox" name="autarquico" value="1" defaultChecked />{" "}
            Contratação atribuída a um só município
          </label>
        )}
        {any("grupotipo") && (
          <label className="mt-3 block">
            <input
              type="checkbox"
              name="grupotipo"
              value={any("grupotipo")}
              defaultChecked
            />{" "}
            Grupo de adjudicantes · {any("grupotipo")}
          </label>
        )}
        {group === "pista" && (
          <input type="hidden" name="grupo" value="pistas" />
        )}
        <label className="my-4 flex items-center gap-2">
          <input
            type="checkbox"
            name="documentos"
            value="1"
            defaultChecked={any("documentos") === "1"}
          />{" "}
          Com contrato ou caderno de encargos consultado
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <button className="rounded-md bg-stone-900 px-4 py-2 font-semibold text-white">
            Pesquisar
          </button>
          <Link className="underline" href={catalog}>
            Limpar filtros
          </Link>
        </div>
      </Form>
      <nav
        aria-label="Grupos de registos"
        className="my-6 flex flex-wrap gap-4"
      >
        {(["indexado", "pista"] as const).map((g) => (
          <Link
            key={g}
            aria-current={group === g ? "page" : undefined}
            className={group === g ? "font-bold underline" : "underline"}
            href={href(catalog, {
              ...query,
              pagina: undefined,
              grupo: g === "pista" ? "pistas" : undefined,
              agregado: g === "pista" ? undefined : query.agregado,
            })}
          >
            {g === "pista" ? "Por validar" : "Contratos indexados"} (
            {matches.filter((r) => r.group === g).length})
          </Link>
        ))}
      </nav>
      <p role="status">
        <strong>
          {rows.length} {group === "pista" ? "registo" : "contrato"}
          {rows.length === 1 ? "" : "s"}
          {group === "pista" ? " por validar" : ""}
        </strong>
        {group === "indexado" && rows.length > 0 && (
          <>
            {" "}
            · {stats.buyers}{" "}
            {stats.buyers === 1
              ? "entidade adjudicante"
              : "entidades adjudicantes"}{" "}
            · {stats.suppliers}{" "}
            {stats.suppliers === 1
              ? "adjudicatário identificado"
              : "adjudicatários identificados"}{" "}
            · {euros(sum(rows))} de valor contratual global
          </>
        )}
      </p>
      {group === "indexado" &&
        (any("valor") === "documentado" ||
          rows.some((r) => r.scope === "Misto/plurianual")) && (
          <p>
            {apportioned.length
              ? `Valor documentado da quadra em ${apportioned.length} contratos com parcela apurada, excluindo o apoio social: ${euros(sum(apportioned, seasonAmount))}.`
              : "Parcela da quadra por apurar nos contratos seleccionados."}
            {estimates.length > 0 &&
              ` Médias estimadas de ${estimates.length} contrato(s): ${euros(sum(estimates, seasonEstimate))}. Total com estimativas: ${euros(sum(apportioned, seasonAmount) + sum(estimates, seasonEstimate))}.`}
          </p>
        )}
      {rows.length === 0 && (
        <p>
          Experimente alargar os filtros ou consulte o outro grupo de registos.
        </p>
      )}
      <ul className="mt-3 divide-y divide-gray-200" aria-label="Resultados">
        {rows.slice((page - 1) * 12, page * 12).map((r) => (
          <li key={r.key} className="py-3">
            <Link
              prefetch={false}
              href={href(`${catalog}/${r.routeKey}`, query)}
              className="inline-block py-1 font-semibold text-primary-dark underline"
            >
              {r.subject}
            </Link>
            <span className="block text-stone-700">
              {r.parties.buyerIds
                .map((id) => directory.names.get(id))
                .join(" · ") || r.buyer}{" "}
              · {r.procedure}
            </span>
            <span className="block text-stone-700">
              Adjudicatário ·{" "}
              {r.parties.supplierIds
                .map((id) => directory.names.get(id))
                .join(" · ") || "Por identificar"}
            </span>
            <span className="block text-sm text-stone-600">
              {r.category} · {group === "pista" ? r.state : r.scope} ·{" "}
              {formatDate(r.published)}
            </span>
            <strong className="block">{euros(r.amount)}</strong>
            {seasonEstimate(r) != null && (
              <span>Média estimada da quadra · {euros(seasonEstimate(r))}</span>
            )}
          </li>
        ))}
      </ul>
      {last > 1 && (
        <nav
          aria-label="Páginas de resultados"
          className="my-4 flex flex-wrap gap-4"
        >
          {page > 1 && (
            <Link
              className="underline"
              href={href(catalog, { ...query, pagina: String(page - 1) })}
            >
              Anterior
            </Link>
          )}
          <span>
            Página {page} de {last}
          </span>
          {page < last && (
            <Link
              className="underline"
              href={href(catalog, { ...query, pagina: String(page + 1) })}
            >
              Seguinte
            </Link>
          )}
        </nav>
      )}
      <p>
        <a href={excel} download>
          Descarregar o levantamento completo em Excel
        </a>
      </p>
    </ProjectoShell>
  );
}
