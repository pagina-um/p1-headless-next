import {
  editorialExportAuth,
  editorialExportDenied,
  EDITORIAL_EXPORT_HEADERS,
} from "@/services/editorial-export-auth";
import { catalog } from "../catalogo";
import { Store, current, enqueue, inspect } from "../estado";
export const dynamic = "force-dynamic";
export const maxDuration = 45;
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: EDITORIAL_EXPORT_HEADERS });
const slugs = Object.keys(catalog);
export async function GET(req: Request) {
  const auth = editorialExportAuth(req.headers);
  if (auth !== "ok") return editorialExportDenied(auth);
  try {
    const rows = await new Store(catalog).read(slugs);
    return reply(
      rows.map(({ slug, state }) => ({
        slug,
        ...state,
        current: current(state),
      }))
    );
  } catch {
    return reply({ error: "Não foi possível consultar os registos." }, 503);
  }
}
export async function POST(req: Request) {
  const auth = editorialExportAuth(req.headers);
  if (auth !== "ok") return editorialExportDenied(auth);
  if (
    req.headers.get("origin") !== new URL(req.url).origin ||
    req.headers.get("x-datapolis") !== "admin" ||
    req.headers.get("content-type") !== "application/json"
  )
    return reply({}, 403);
  try {
    const raw = await req.text();
    if (raw.length > 1024) return reply({}, 413);
    const { action, slug, target } = JSON.parse(raw);
    const batch = action === "pending";
    if (
      !["pending", "update", "check", "restore", "cancel"].includes(action) ||
      (!batch && !slugs.includes(slug)) ||
      (action === "restore" && (!target || typeof target !== "string"))
    )
      return reply({}, 400);
    const db = new Store(catalog);
    const check =
      action === "check" ? await inspect(catalog[slug].probe) : undefined;
    const changes = await db.change(batch ? slugs : [slug], (s) => {
      if (check) return { ...s, check };
      if (action === "cancel") {
        if (!s.job || s.job.started || s.job.id !== target) return null;
        return {
          check: s.check,
          history: [
            {
              ...s.job,
              at: new Date().toISOString(),
              outcome: "failed" as const,
              reason: "cancelled",
            },
            ...s.history,
          ].slice(0, 30),
        };
      }
      if (s.job || (batch && current(s))) return null;
      return enqueue(s, action === "restore" ? target : undefined);
    });
    if (!batch && !changes.length)
      return reply(
        { error: "O estado mudou. Volte a consultar o projecto." },
        409
      );
    return reply({ count: changes.length, check });
  } catch (e) {
    if (
      e instanceof SyntaxError ||
      e instanceof TypeError ||
      (e instanceof Error && e.message === "target")
    )
      return reply({}, 400);
    return reply({}, 503);
  }
}
