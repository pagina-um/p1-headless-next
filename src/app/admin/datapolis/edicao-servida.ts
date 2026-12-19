import { after } from "next/server";
import { createHash } from "node:crypto";
import { Store } from "./estado";
import { catalog } from "./catalogo";

const nextCheck = new Map<string, number>();
// Independent server observation. No client input to the digest, job or destination.
// It cannot complete a job, certify an origin or modify the last valid receipt.
export function editionResponse(
  slug: "casos-de-politica" | "natal-em-contas",
  body: string,
  request: Request,
) {
  const res = new Response(body, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  if (
    process.env.VERCEL_ENV !== "production" ||
    !commit ||
    !/^[a-f0-9]{40}$/.test(commit) ||
    request.method !== "GET" ||
    request.headers.get("host") !== "paginaum.pt" ||
    new URL(request.url).pathname !== new URL(catalog[slug].probe).pathname ||
    new URL(request.url).search ||
    (nextCheck.get(slug) ?? 0) > Date.now()
  )
    return res;
  nextCheck.set(slug, Date.now() + 15000);
  const at = new Date().toISOString();
  const hash = createHash("sha256").update(body).digest("hex");
  after(async () => {
    try {
      await new Store(catalog).change([slug], (s) => {
        if (!s.job?.started || s.job.action === "restore" || s.job.started > at)
          return null;
        const old = (
          s as typeof s & {
            served?: { id: string; at: string; hash: string; commit: string };
          }
        ).served;
        if (
          old?.id === s.job.id &&
          old.hash === hash &&
          old.commit === commit &&
          Date.parse(at) - Date.parse(old.at) < 60000
        )
          return null;
        return { ...s, served: { id: s.job.id, hash, at, commit } };
      });
    } catch {
      console.warn("DATAPOLIS · Falha no registo da leitura em produção", slug);
    }
  });
  return res;
}
