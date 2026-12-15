import { getCatalogue } from "./dados";
import { interpret } from "./interpretar";
import { Clarify, resolvePlan } from "./resolver";
import type { Answer } from "./modelo";
export const dynamic = "force-dynamic";
export const maxDuration = 40;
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
export async function POST(request: Request) {
  if (
    request.headers.get("origin") &&
    request.headers.get("origin") !== new URL(request.url).origin
  )
    return result({}, 403);
  let question = "";
  try {
    const raw = await request.text();
    if (raw.length > 1500) return result({}, 400);
    question = JSON.parse(raw).question.trim();
  } catch {
    return result({}, 400);
  }
  if (question.length < 5 || question.length > 320)
    return result(
      { text: "Escreve uma pergunta entre 5 e 320 caracteres." },
      400
    );
  const c = await getCatalogue();
  const key =
    c.edition + "/" + question.toLocaleLowerCase("pt").replace(/\s+/g, " ");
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
      const { plan, via } = await interpret(c, question);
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
      const live = c.entries.some((e) => e.project === plan.project && e.id === plan.id && e.live);
      if (!live) {
        if (cache.size >= 200) cache.delete(cache.keys().next().value as string);
        cache.set(key, reply);
      }
      return reply;
    })();
  active.set(key, job);
  try {
    return result(await job);
  } catch (error) {
    return error instanceof Clarify
      ? result({ text: error.message })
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
