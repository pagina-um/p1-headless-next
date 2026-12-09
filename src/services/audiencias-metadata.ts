import { HISTORIAS, historiaPath } from "@/historias/registry";
import { PROJECTOS, projectoHref } from "@/projectos/registry";
import type { AudienciasPageRow, AudienciasRow } from "@/types/audiencias";

type EditorialMetadata = Pick<AudienciasPageRow, "title" | "type" | "author" | "categories" | "publishedAt" | "metadataSource">;
const metadataCache = new Map<string, { expiresAt: number; metadata: EditorialMetadata }>();

function canonicalPath(path: string): string {
  return path.replace(/\/+$/, "") || "/";
}

function plainText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/<[^>]*>/g, "").replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity: string) => {
    const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
    if (entity[0] !== "#") return named[entity.toLowerCase()] ?? whole;
    const number = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : whole;
  }).trim();
}

function repositoryMetadata(path: string): EditorialMetadata | null {
  const normalised = canonicalPath(path);
  const history = HISTORIAS.find((item) => canonicalPath(historiaPath(item)) === normalised);
  if (history) return { title: history.title, type: "article", author: history.author, categories: history.antetitulo ? [history.antetitulo] : [], publishedAt: history.publishedAt, metadataSource: "repository" };
  const project = PROJECTOS.find((item) => {
    const href = projectoHref(item);
    return !item.href && (normalised === href || normalised.startsWith(`${href}/`));
  });
  if (project) return { title: project.title, type: "project", author: project.credits ?? null, categories: ["Projectos"], publishedAt: project.publishedAt, metadataSource: "repository" };
  const titles: Record<string, string> = {
    "/": "Página inicial", "/donativos": "Donativos", "/projectos": "Projectos",
    "/cultura": "Cultura", "/sobre": "Sobre o PÁGINA UM", "/contactos": "Contactos",
  };
  if (titles[normalised]) return { title: titles[normalised], type: "page", author: null, categories: [], publishedAt: null, metadataSource: "route" };
  return null;
}

function articleSlug(path: string): string | null {
  const match = /^\/\d{4}\/\d{2}\/\d{2}\/([^/]+)\/?$/.exec(path);
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch { return match[1]; }
}

async function fetchBatch(entries: Array<{ path: string; slug: string }>, timeoutMs: number): Promise<Map<string, EditorialMetadata>> {
  const result = new Map<string, EditorialMetadata>();
  const base = process.env.NEXT_PUBLIC_WP_URL;
  if (!base) return result;
  let url: URL;
  try { url = new URL("graphql", base.endsWith("/") ? base : `${base}/`); } catch { return result; }
  if (!["https:", "http:"].includes(url.protocol)) return result;
  const variables: Record<string, string> = {};
  const declarations = entries.map((entry, index) => {
    variables[`slug${index}`] = entry.slug;
    return `$slug${index}: String!`;
  });
  const selections = entries.map((_, index) => `p${index}: postBy(slug: $slug${index}) { title date uri author { node { name } } categories { nodes { name } } }`);
  try {
    const response = await fetch(url, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(timeoutMs),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: `query AudienceArticleMetadata(${declarations.join(", ")}) { ${selections.join(" ")} }`, variables }),
    });
    if (!response.ok) return result;
    const body = await response.json();
    if (!body?.data || typeof body.data !== "object") return result;
    entries.forEach((entry, index) => {
      const post = body.data[`p${index}`];
      const title = plainText(post?.title);
      if (!title || typeof post?.uri !== "string") return;
      // A slug alone is insufficient if an article has moved or the path identifies another item.
      if (canonicalPath(post.uri) !== canonicalPath(entry.path)) return;
      const metadata: EditorialMetadata = {
        title, type: "article", author: plainText(post.author?.node?.name) || null,
        categories: Array.isArray(post.categories?.nodes) ? post.categories.nodes.map((item: { name?: unknown }) => plainText(item?.name)).filter(Boolean) : [],
        publishedAt: typeof post.date === "string" ? post.date : null,
        metadataSource: "wordpress",
      };
      result.set(entry.path, metadata);
      if (metadataCache.size >= 1000) metadataCache.delete(metadataCache.keys().next().value as string);
      metadataCache.set(entry.path, { expiresAt: Date.now() + 3_600_000, metadata });
    });
  } catch {
    // Missing metadata does not turn verified traffic into zero or fail the report.
  }
  return result;
}

export async function enrichAudienciasPages(rows: AudienciasRow[], budgetMs = 8000): Promise<AudienciasPageRow[]> {
  const resolved = new Map<string, EditorialMetadata>();
  const pending: Array<{ path: string; slug: string }> = [];
  for (const row of rows) {
    const fromRegistry = repositoryMetadata(row.key);
    const cached = metadataCache.get(row.key);
    if (fromRegistry) resolved.set(row.key, fromRegistry);
    else if (cached && cached.expiresAt > Date.now()) resolved.set(row.key, cached.metadata);
    else {
      const slug = articleSlug(row.key);
      if (slug) pending.push({ path: row.key, slug });
    }
  }
  // Bounded batches avoid issuing a request per article to the WordPress backend.
  const deadline = Date.now() + Math.max(0, Math.min(8000, budgetMs));
  for (let offset = 0; offset < pending.length; offset += 40) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const batches = [pending.slice(offset, offset + 20), pending.slice(offset + 20, offset + 40)].filter((batch) => batch.length);
    const results = await Promise.all(batches.map((batch) => fetchBatch(batch, remaining)));
    for (const batch of results) for (const [path, metadata] of Array.from(batch)) resolved.set(path, metadata);
  }
  return rows.map((row) => {
    const metadata = resolved.get(row.key) ?? {
      title: row.key || "Caminho não identificado", type: articleSlug(row.key) ? "article" as const : "unknown" as const,
      author: null, categories: [], publishedAt: null, metadataSource: "unavailable" as const,
    };
    return { ...row, path: row.key, ...metadata };
  });
}
