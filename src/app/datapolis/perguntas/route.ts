import { contractSheet, recordEntry } from "../registos/tipos";
import { candidates } from "./pesquisar";
import { getCatalogue } from "./dados";
import { interpret } from "./interpretar";
import { Clarify, planSchema, resolvePlan, compatibleSeries } from "./resolver";
import { fold, type Answer, type Plan } from "./modelo";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const result = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
const active = new Map<string, Promise<Answer>>();
const cache = new Map<string, Answer>();
export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const slug = search.get("project"),
    terms = fold((search.get("query") ?? "").slice(0, 100))
      .split(" ")
      .filter(Boolean);
  const page = Number(search.get("page") ?? 0);
  if (!Number.isSafeInteger(page) || page < 0 || page > 50000)
    return result({}, 400);
  const c = await getCatalogue();
  const selected = (search.get("query") ?? "").trim().toLowerCase();
  const projects = new Map(c.projects.map((p) => [p.slug, p.title]));
  const entries = (
    search.get("registos") === "1" && projects.has(contractSheet.project)
      ? [contractSheet, ...c.entries.map(recordEntry)]
      : c.entries
  )
    .filter((e) => {
      if (slug ? e.project !== slug : !terms.length) return false;
      if (!terms.length) return true;
      const label = fold(
        [
          e.title,
          e.id,
          e.project,
          projects.get(e.project),
          e.terms,
          e.entities,
          e.unit,
          e.columns?.map((c) => c[0] + " " + c[2]).join(" "),
        ].join(" ")
      );
      return terms.every((t) => label.includes(t));
    })
    .sort(
      (a, b) =>
        Number(b.id === selected) - Number(a.id === selected) ||
        Number(fold(b.title) === terms.join(" ")) -
          Number(fold(a.title) === terms.join(" ")) ||
        Number(!!b.live) - Number(!!a.live) ||
        a.title.localeCompare(b.title, "pt")
    );
  const counterparts = new Map<string, { id: string; project: string }>();
  for (const e of c.entries) {
    if (
      e.project !== "memoria-economica-portugal" &&
      e.project !== "memoria-estatistica-portugal"
    )
      continue;
    const key = /^(?:bp-|stat-\d{2}-slep-)(\d+)$/.exec(e.id)?.[1];
    if (key)
      counterparts.set(e.project + "/" + key, { id: e.id, project: e.project });
  }
  function counterpart(project: string, id: string) {
    const key = /^(?:bp-|stat-\d{2}-slep-)(\d+)$/.exec(id)?.[1];
    if (!key) return;
    const other = counterparts.get(
      (project === "memoria-economica-portugal"
        ? "memoria-estatistica-portugal"
        : "memoria-economica-portugal") +
        "/" +
        key
    );
    if (other && compatibleSeries({ project, id }, other))
      return { ...other, title: projects.get(other.project) };
  }
  return result({
    projects: c.projects,
    total: entries.length,
    entries: entries
      .slice(page * 60, page * 60 + 60)
      .map(({ project, id, kind, title, unit, columns, allowed }) => ({
        project,
        id,
        kind,
        title,
        unit,
        columns,
        allowed,
        counterpart: counterpart(project, id),
      })),
  });
}
export async function POST(request: Request) {
  if (
    request.headers.get("origin") &&
    request.headers.get("origin") !== new URL(request.url).origin
  )
    return result({}, 403);
  let question = "";
  let exact: Plan | undefined;
  try {
    const raw = await request.text();
    if (raw.length > 1500) return result({}, 400);
    const value = JSON.parse(raw);
    if (value.plan) {
      const parsed = planSchema.safeParse(value.plan);
      if (!parsed.success)
        return result(
          {
            text: "Verifica os períodos e os filtros. Usa anos ou datas no formato AAAA-MM-DD e até cinco filtros.",
          },
          400
        );
      exact = parsed.data;
    } else question = value.question.trim();
  } catch {
    return result({}, 400);
  }
  if (!exact && (question.length < 5 || question.length > 320))
    return result(
      { text: "Escreve uma pergunta entre 5 e 320 caracteres." },
      400
    );
  const c = await getCatalogue();
  const key =
    c.edition +
    (exact
      ? "/plano/" + JSON.stringify(exact)
      : "/texto/" + question.toLocaleLowerCase("pt").replace(/\s+/g, " "));
  const known = cache.get(key);
  if (known) return result(known);
  if (!active.has(key) && active.size >= 4)
    return result(
      {
        text: "Há outras consultas em curso. Tenta novamente dentro de instantes.",
      },
      429
    );
  const job =
    active.get(key) ??
    (async (): Promise<Answer> => {
      const { plan, via } = exact
        ? { plan: exact, via: "directa" as const }
        : await interpret(c, question);
      const r = await resolvePlan(plan);
      const reply: Answer = {
        text: r.sentence,
        proof: r.href,
        title: r.title,
        project: r.project,
        period: r.period,
        date: r.date,
        via,
      };
      if (r.points.length > 1) {
        reply.points = r.points;
        reply.unit = r.unit;
        reply.highlight = r.highlight;
      } else {
        reply.columns = r.columns;
        reply.rows = r.rows.slice(0, 3);
      }
      const live =
        !!plan.other ||
        plan.project === "atlas-demografico" ||
        c.entries.some(
          (e) => e.project === plan.project && e.id === plan.id && e.live
        );
      if (!live) {
        if (cache.size >= 200)
          cache.delete(cache.keys().next().value as string);
        cache.set(key, reply);
      }
      return reply;
    })();
  active.set(key, job);
  try {
    return result(await job);
  } catch (error) {
    return error instanceof Clarify
      ? result({
          text: error.message,
          suggestions: exact
            ? undefined
            : candidates(c, question)
                .slice(0, 4)
                .map(({ e }) => ({
                  id: e.id,
                  project: e.project,
                  title: e.title,
                  projectTitle:
                    c.projects.find((p) => p.slug === e.project)?.title ??
                    e.project,
                })),
        })
      : result(
          {
            text: "Não consegui abrir os dados de suporte desta consulta. Tenta novamente.",
          },
          503
        );
  } finally {
    active.delete(key);
  }
}
