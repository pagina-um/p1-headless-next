import { WP_URL } from "@/services/config";
import { editorialExportAuth, editorialExportDenied, EDITORIAL_EXPORT_HEADERS } from "@/services/editorial-export-auth";
import { allowedAsset, dayParts, lisbonDay, MAX_ASSET_BYTES, publicArticleUrl, utcPublication, validRange } from "@/services/editorial-export-core";
import { historiasMeta, historiaPath } from "@/historias/registry";
import { INFOGRAFIAS } from "@/infografias/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const LIST = `
query EditorialInventory($after: String, $range: DateQueryInput!) {
  posts(first: 30, after: $after, where: {
    status: PUBLISH, hasPassword: false, dateQuery: $range,
    orderby: [{field: DATE, order: DESC}, {field: SLUG, order: DESC}]
  }) {
    pageInfo { hasNextPage endCursor }
    nodes { databaseId slug title date dateGmt status hasPassword isRestricted isPreview isRevision author { node { name } } categories(first: 100) { nodes { name } } }
  }
}`;
const ARTICLE = `
query EditorialArticle($id: ID!) {
  post(id: $id, idType: DATABASE_ID) {
    databaseId slug date dateGmt modified modifiedGmt status hasPassword isRestricted isPreview isRevision
    title excerpt content uri
    postFields { antetitulo chamadaDestaque chamadaManchete }
    author { node { name slug } }
    categories(first: 100) { pageInfo { hasNextPage } nodes { databaseId name slug parentDatabaseId } }
    tags(first: 100) { pageInfo { hasNextPage } nodes { databaseId name slug } }
    featuredImage { node { databaseId sourceUrl altText caption description title srcSet mediaDetails { width height } } }
  }
}`;

type Publication = {
  databaseId: number;
  slug: string;
  title?: string;
  author?: { node?: { name?: string } };
  categories?: { nodes?: { name: string }[] };
  date: string;
  dateGmt?: string | null;
  status?: string | null;
  hasPassword?: boolean | null;
  isRestricted?: boolean | null;
  isPreview?: boolean | null;
  isRevision?: boolean | null;
};
function published(p: Publication | null | undefined): p is Publication {
  return !!p && p.status?.toLowerCase() === "publish" && p.hasPassword !== true &&
    p.isRestricted !== true && p.isPreview !== true && p.isRevision !== true;
}
function json(value: unknown, status = 200) {
  return Response.json(value, { status, headers: EDITORIAL_EXPORT_HEADERS });
}
async function wp<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  if (!WP_URL) throw new Error("WP unavailable");
  const res = await fetch(WP_URL.replace(/\/+$/, "") + "/graphql", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000),
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error("WordPress HTTP " + res.status);
  const body = await res.json();
  if (body.errors?.length || !body.data) throw new Error("GraphQL response incomplete");
  return body.data as T;
}

async function asset(url: string) {
  const permitted = allowedAsset(url, WP_URL);
  if (!permitted) return json({ error: "Origem de imagem não autorizada." }, 400);
  // Follow redirects only after validating each destination against the same allowlist.
  let current = permitted;
  const signal = AbortSignal.timeout(45000);
  let response = await fetch(current, { cache: "no-store", redirect: "manual", signal, headers: { Accept: "image/*" } });
  for (let hop = 0; hop < 3 && [301,302,303,307,308].includes(response.status); hop++) {
    const location = response.headers.get("location");
    await response.body?.cancel();
    const next = location && allowedAsset(new URL(location, current).href, WP_URL);
    if (!next) return json({ error: "Redireccionamento de imagem não autorizado." }, 502);
    current = next;
    response = await fetch(current, { cache: "no-store", redirect: "manual", signal, headers: { Accept: "image/*" } });
  }
  const mime = (response.headers.get("content-type") || "").split(";")[0].trim();
  const length = Number(response.headers.get("content-length") || 0);
  if (!response.ok || !response.body || !/^image\/(?:jpeg|png|gif|webp|avif|svg\+xml|tiff|bmp|x-icon|vnd\.microsoft\.icon)$/i.test(mime)) {
    await response.body?.cancel();
    return json({ error: "Imagem indisponível ou formato inesperado." }, 502);
  }
  if (length > MAX_ASSET_BYTES) {
    await response.body.cancel();
    return json({ error: "Imagem excede 25 MiB." }, 413);
  }
  let bytes = 0;
  const limited = response.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > MAX_ASSET_BYTES) controller.error(new Error("Asset limit"));
      else controller.enqueue(chunk);
    },
  }));
  return new Response(limited, {
    headers: { ...EDITORIAL_EXPORT_HEADERS, "Content-Type": mime,
      "Content-Disposition": "attachment", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}

export async function GET(request: Request) {
  const auth = editorialExportAuth(request.headers);
  if (auth !== "ok") return editorialExportDenied(auth);
  const q = new URL(request.url).searchParams;
  const kind = q.get("kind") || "list";
  try {
    if (kind === "asset") return await asset(q.get("url") || "");
    if (kind === "article") {
      const id = q.get("id") || "";
      if (!/^[1-9]\d{0,14}$/.test(id)) return json({ error: "Identificador inválido." }, 400);
      const data = await wp<{ post: (Publication & { content?: string | null }) | null }>(ARTICLE, { id });
      if (!published(data.post)) return json({ error: "Artigo público não encontrado." }, 404);
      if (typeof data.post.content !== "string") return json({ error: "Corpo do artigo indisponível." }, 502);
      return json({ article: { ...data.post, url: publicArticleUrl(data.post.date, data.post.slug) } });
    }
    if (kind !== "list") return json({ error: "Operação inválida." }, 400);
    const from = q.get("from") || "", to = q.get("to") || "", after = q.get("after");
    const now = new Date();
    const requested = q.get("cutoff") || now.toISOString();
    const cutoff = new Date(requested);
    if (!validRange(from, to) || !Number.isFinite(cutoff.getTime()) || cutoff > now ||
        (after && after.length > 1024)) return json({ error: "Intervalo inválido (máximo de 31 dias) ou fecho inválido." }, 400);
    const effectiveTo = to < lisbonDay(cutoff) ? to : lisbonDay(cutoff);
    if (effectiveTo < from) return json({ items: [], next: null, cutoff: cutoff.toISOString(), stories: [], infografias: {} });
    const data = await wp<{ posts: { nodes: Publication[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } } }>(LIST, {
      after, range: { after: dayParts(from), before: dayParts(effectiveTo), inclusive: true },
    });
    if (!Array.isArray(data.posts?.nodes) || !data.posts.pageInfo ||
        (data.posts.pageInfo.hasNextPage && !data.posts.pageInfo.endCursor)) throw new Error("Incomplete pagination");
    const items = data.posts.nodes.filter(p => {
      if (!published(p)) return false;
      const day = p.date?.slice(0, 10);
      const time = utcPublication(p.dateGmt);
      return day >= from && day <= effectiveTo && (time === null || time <= cutoff.getTime());
    }).map(p => ({ ...p, url: publicArticleUrl(p.date, p.slug) }));
    const stories = after ? [] : historiasMeta()
      .filter(s => s.publishedAt >= from && s.publishedAt <= effectiveTo)
      .map(s => ({ ...s, url: "https://paginaum.pt" + historiaPath(s) }));
    const infografias = after ? {} : Object.fromEntries(Object.entries(INFOGRAFIAS).map(([slug, i]) =>
      [slug, { title: i.title, url: "https://paginaum.pt/infografias/" + slug }]));
    return json({ items, next: data.posts.pageInfo.hasNextPage ? data.posts.pageInfo.endCursor : null,
      cutoff: cutoff.toISOString(), stories, infografias });
  } catch {
    // Never return backend host, credentials, stack trace or private data.
    return json({ error: "Não foi possível concluir a consulta à fonte. Repita a operação." }, 502);
  }
}
