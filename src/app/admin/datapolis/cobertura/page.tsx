import Link from "next/link";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { getCatalogue, getDatum } from "@/app/datapolis/perguntas/dados";
import { sourceVersions } from "@/app/datapolis/perguntas/federados";
import {
  num,
  type Catalogue,
  type Plan,
} from "@/app/datapolis/perguntas/modelo";
import { catalog } from "../catalogo";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
export const metadata = {
  title: "Cobertura da pesquisa | Central DATAPOLIS",
  robots: { index: false, follow: false },
};

const sample: Record<string, string> = {
  "memoria-economica-portugal": "bp-12518303",
  "memoria-estatistica-portugal": "stat-09-ine-0006869",
  "atlas-imigracao": "contribuintes-directos",
  "atlas-da-mortalidade": "series-diarias",
  "atlas-demografico": "ine-pop",
  "atlas-dos-internamentos": "diagnosticos-unidades",
  "atlas-da-jurisprudencia": "acordaos",
};
async function check(c: Catalogue, slug: string) {
  const entries = c.entries.filter((e) => e.project === slug);
  const native = entries.filter(
    (e) => e.live || e.project === "atlas-demografico"
  );
  const e = native.find((e) => e.id === sample[slug]) ?? native[0];
  const manifest = sourceVersions.get(slug);
  const basic = {
    entries: entries.length,
    direct: native.length,
    manifest,
    fields:
      e?.columns
        ?.map((col) => col[0] + (col[2] ? " (" + col[2] + ")" : ""))
        .join(" · ") ?? e?.unit,
    dataset: e?.title,
  };
  if (!e)
    return {
      ...basic,
      ok: false,
      detail:
        "Sem leitor directo disponível. Verificar a integração na origem.",
    };
  const period =
    slug === "observatorio-das-urgencias"
      ? "2026-10"
      : slug === "atlas-dos-cursos-superiores"
        ? "2026"
        : slug === "atlas-da-mortalidade"
          ? "2021"
          : [
                "escolas-em-contexto",
                "atlas-do-futebol",
                "atlas-dos-internamentos",
              ].includes(slug)
            ? "2024"
            : "2025";
  const p: Plan = {
    project: slug,
    id: e.id,
    op: "listar",
    column: -1,
    from: period,
    to: period,
    filters:
      slug === "atlas-do-futebol"
        ? [{ column: 2, value: "Liga dos Campeões da UEFA" }]
        : slug === "atlas-da-mortalidade"
          ? [{ column: 0, value: "Portugal" }]
          : [],
    other: "",
    otherProject: "",
  };
  try {
    const d = await getDatum(e, p);
    const digest = createHash("sha256");
    let first = "",
      last = "";
    const ix =
      d.kind === "series"
        ? 0
        : (d.columns?.findIndex((col) => col[1] === "date") ?? -1);
    for (const row of d.rows) {
      if (row.length !== (d.columns?.length ?? 2)) throw Error();
      digest.update(JSON.stringify(row));
      const dt = row[ix];
      if (typeof dt === "string" && dt) {
        if (!first || dt < first) first = dt;
        if (dt > last) last = dt;
      }
    }
    if (!d.rows.length) throw Error();
    return {
      ...basic,
      ok: true,
      detail:
        num(d.rows.length) +
        " linhas lidas" +
        (first ? " · " + first + " a " + last : "") +
        " · SHA-256 " +
        digest.digest("hex").slice(0, 16),
    };
  } catch {
    return {
      ...basic,
      ok: false,
      detail:
        "Leitura sem confirmação. Conferir os dados e o formato da fonte.",
    };
  }
}
export default async function Coverage() {
  if (editorialExportAuth(new Headers(await headers())) !== "ok")
    return <main>Acesso reservado à administração.</main>;
  const c = await getCatalogue(),
    projects = c.projects.filter((p) => p.slug !== "corpus");
  const checks = new Map<string, Awaited<ReturnType<typeof check>>>();
  let i = 0;
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (i < projects.length) {
        const slug = projects[i++].slug;
        checks.set(slug, await check(c, slug));
      }
    })
  );
  const passed = Array.from(checks.values()).filter((v) => v.ok).length;
  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <Link className="text-red-800 underline" href="/admin/datapolis">
        Voltar à Central
      </Link>
      <h1 className="mt-5 border-t-4 border-red-800 pt-4 font-serif text-3xl font-bold">
        Cobertura da pesquisa
      </h1>
      <p className="mt-4 font-semibold">
        {passed} de {projects.length} projectos com leitura confirmada ·{" "}
        {new Date().toLocaleString("pt-PT", { timeZone: "Europe/Lisbon" })}
      </p>
      <p className="my-4 max-w-3xl">
        Esta conferência testa um quadro de cada projecto e indica o período das
        linhas recebidas. Os restantes campos, séries e períodos continuam por
        verificar neste teste. O CORPUS mantém a gestão autónoma.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {projects.map((p) => {
          const r = checks.get(p.slug)!;
          return (
            <section
              className="min-w-0 border-t border-stone-300 py-4"
              key={p.slug}
            >
              <h2 className="text-lg font-bold">
                <Link href={p.href}>{p.title}</Link>
              </h2>
              <p className="text-sm">
                {p.slug} ·{" "}
                {Object.hasOwn(catalog, p.slug)
                  ? catalog[p.slug].time
                  : "Sem rotina registada"}
              </p>
              <p className="mt-2">
                {num(r.entries)} entradas no catálogo · {num(r.direct)} com
                leitura directa
              </p>
              <p>{r.dataset}</p>
              <p className="text-sm">{r.fields}</p>
              <p
                className={
                  r.ok
                    ? "mt-2 font-semibold"
                    : "mt-2 font-semibold text-red-800"
                }
              >
                {r.detail}
              </p>
              <p className="text-sm">
                {r.manifest
                  ? "Versão do manifesto · " + r.manifest.slice(0, 16)
                  : "Manifesto versionado não confirmado"}
              </p>
            </section>
          );
        })}
      </div>
    </main>
  );
}
