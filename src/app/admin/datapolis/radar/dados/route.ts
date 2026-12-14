import { scan } from "../pesquisa";
import {
  editorialExportAuth,
  editorialExportDenied,
  EDITORIAL_EXPORT_HEADERS,
} from "@/services/editorial-export-auth";
import { catalog } from "../../catalogo";
import { access } from "../arquivo";
import { choose, fresh, eligible, settings } from "../motor";
import { defaults, stages, type Radar } from "../modelo";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
const slugs = Object.keys(catalog);
const view = (r: Radar) => {
  const { version, settings, items, digest, dispatch } = r;
  return {
    scan: r.scan,
    week: items
      .filter((i) => fresh(i.observed, new Date(), 7))
      .map((i) => i.id),
    recent: items
      .filter((i) =>
        fresh(i.observed, new Date(), i.requested ? i.brief?.days : 14)
      )
      .map((i) => i.id),
    available: items.filter((i) => eligible(r, i)).map((i) => i.id),
    version,
    settings,
    items,
    digest,
    dispatch,
  };
};
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: EDITORIAL_EXPORT_HEADERS });
export async function GET(req: Request) {
  const auth = editorialExportAuth(req.headers);
  if (auth !== "ok") return editorialExportDenied(auth);
  try {
    return reply(await access(defaults(slugs), view));
  } catch {
    return reply({}, 503);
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
    if (raw.length > 16000) return reply({}, 413);
    const data = JSON.parse(raw);
    return reply(
      await access(
        defaults(slugs),
        async (r) => {
          if (r.version !== data.version) throw Error("conflict");
          if (data.action === "scan") await scan(r, data.days);
          else if (data.action === "choose")
            choose(r, data.id, data.selected, new Date(), data.brief);
          else if (data.action === "settings")
            r.settings = settings(data.settings, slugs);
          else if (data.action === "stage" && stages.includes(data.stage)) {
            const item = r.items.find((i) => i.id === data.id);
            if (!item || r.dispatch?.ids.includes(item.id))
              throw Error("invalid");
            if (["Publicado", "Arquivar", "Descartar"].includes(data.stage))
              delete item.requested;
            item.stage = data.stage;
            item.reviewed = new Date().toISOString();
          } else throw Error("invalid");
          r.version++;
          return view(r);
        },
        true
      )
    );
  } catch (e) {
    return reply(
      {},
      e instanceof Error && e.message === "conflict"
        ? 409
        : e instanceof Error && ["config", "storage"].includes(e.message)
          ? 503
          : 400
    );
  }
}
