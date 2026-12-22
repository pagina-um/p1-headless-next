"use client";

import { useState } from "react";
import { csvCell, lisbonDay, MAX_ZIP_BYTES, safeName, SITE, validRange } from "@/services/editorial-export-core";
import { editorialBooks, editorialLogo, editorialShop } from "@/services/editorial-export-brand";
import { buildZip } from "@/services/editorial-export-zip";

type Publication = { databaseId: number; slug: string; title?: string; author?: { node?: { name?: string } }; categories?: { nodes?: { name: string }[] }; date: string; dateGmt?: string | null; url: string };
type Taxonomy = { databaseId: number; name: string; slug: string; parentDatabaseId?: number };
type Media = { databaseId?: number; sourceUrl?: string; altText?: string; caption?: string; description?: string; title?: string; srcSet?: string; mediaDetails?: { width?: number; height?: number } };
type Article = Publication & {
  title: string; content: string; excerpt?: string; modified?: string; modifiedGmt?: string;
  author?: { node?: { name?: string; slug?: string } };
  postFields?: { antetitulo?: string; chamadaDestaque?: string; chamadaManchete?: string };
  categories?: { nodes?: Taxonomy[]; pageInfo?: { hasNextPage?: boolean } };
  tags?: { nodes?: Taxonomy[]; pageInfo?: { hasNextPage?: boolean } };
  featuredImage?: { node?: Media };
};
type Story = { slug: string; title: string; author: string; publishedAt: string; url: string; lede?: string; cover?: { src: string; alt: string; credit?: string } };
type List = { items: Publication[]; next: string | null; cutoff: string; stories: Story[]; infografias: Record<string, { title: string; url: string }> };
type Asset = { path: string; sha256: string; bytes: number; mime: string; source: string };
type Entry = { name: string; bytes: Uint8Array<ArrayBuffer> };
type Inventory = { id: string; title: string; author: string; date: string; dateGmt: string; modified: string; categories: string; tags: string; url: string; file: string; status: string };
const enc = new TextEncoder();
const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif",
  "image/avif": "avif", "image/svg+xml": "svg", "image/tiff": "tif", "image/bmp": "bmp",
  "image/x-icon": "ico", "image/vnd.microsoft.icon": "ico",
};

function absolute(raw: string, base = SITE): string {
  try {
    const u = new URL(raw, base);
    if (!["https:", "http:"].includes(u.protocol) || u.username || u.password) return "";
    if (u.pathname.includes("/wp-content/uploads/") && !/^https?:\/\//i.test(raw)) {
      return SITE + "/media/" + u.pathname.split("/wp-content/uploads/")[1] + u.search;
    }
    return u.href;
  } catch { return ""; }
}

function candidates(src: string | null | undefined, srcset?: string | null): string[] {
  const variants = (srcset || "").split(",").map(item => {
    const [url, size] = item.trim().split(/\s+/);
    return { url, width: parseFloat(size || "0") || 0 };
  }).sort((a, b) => b.width - a.width).map(x => x.url);
  // WordPress sourceUrl and linked originals often have higher resolution
  // than the largest responsive derivative. Prefer the explicit original.
  return Array.from(new Set([src || "", ...variants].map(x => x && absolute(x)).filter(Boolean)));
}

function template(html: string) {
  const t = document.createElement("template");
  t.innerHTML = html;
  return t;
}
function plain(html: string | undefined) { return template(html || "").content.textContent?.trim() || ""; }
function escape(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
async function endpoint(base: string, params: Record<string, string>, signal: AbortSignal) {
  const r = await fetch(base + "?" + new URLSearchParams(params), {
    credentials: "same-origin", cache: "no-store", signal,
  });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r;
}
async function inventory(base: string, from: string, to: string, signal: AbortSignal, cutoff?: string): Promise<List> {
  const result: List = { items: [], next: null, cutoff: "", stories: [], infografias: {} };
  const cursors = new Set<string>(), ids = new Map<number, string>();
  let next: string | null = null;
  do {
    const p: Record<string, string> = { kind: "list", from, to };
    if (next) p.after = next;
    if (cutoff) p.cutoff = cutoff;
    const page: List = await (await endpoint(base, p, signal)).json();
    if (!Array.isArray(page.items) || !page.cutoff) throw new Error("Inventário inválido.");
    if (!cutoff) cutoff = page.cutoff;
    if (page.cutoff !== cutoff) throw new Error("Hora de fecho inconsistente.");
    if (!next) { result.stories = page.stories || []; result.infografias = page.infografias || {}; }
    for (const item of page.items) {
      const fingerprint = JSON.stringify([item.slug, item.date, item.dateGmt]);
      const previous = ids.get(item.databaseId);
      if (previous !== undefined) {
        if (previous !== fingerprint) throw new Error("Artigo alterado durante a paginação. Repita a recolha.");
        continue;
      }
      ids.set(item.databaseId, fingerprint); result.items.push(item);
    }
    next = page.next;
    if (next) {
      if (cursors.has(next)) throw new Error("Paginação incompleta.");
      cursors.add(next);
    }
    if (cursors.size > 200) throw new Error("Intervalo demasiado extenso.");
  } while (next);
  result.cutoff = cutoff!;
  return result;
}

function safeDocument(t: HTMLTemplateElement, base: string) {
  // The exact source remains in JSON. The HTML reading copy has no scripts,
  // active embeds or form submissions; source links and static figures stay.
  t.content.querySelectorAll("script,style,base,meta,link,form,object,embed").forEach(el => el.remove());
  t.content.querySelectorAll("iframe").forEach(el => {
    const url = absolute(el.getAttribute("src") || "", base);
    const a = document.createElement("a");
    a.textContent = "Consultar elemento incorporado na publicação original";
    if (url) a.href = url;
    el.replaceWith(a);
  });
  t.content.querySelectorAll("*").forEach(el => {
    for (const attr of Array.from(el.attributes)) {
      if (/^on/i.test(attr.name) || ["srcdoc", "formaction", "ping"].includes(attr.name.toLowerCase()))
        el.removeAttribute(attr.name);
    }
  });
  t.content.querySelectorAll("a[href]").forEach(a => {
    const h = a.getAttribute("href") || "";
    if (h.startsWith("#")) return;
    if (/^(mailto:|tel:)/i.test(h)) return;
    const url = absolute(h, base);
    if (url) a.setAttribute("href", url); else a.removeAttribute("href");
  });
}

function documentHtml(article: Article, body: string, cover: Asset | null) {
  const title = plain(article.title), author = article.author?.node?.name || "";
  const kicker = article.postFields?.antetitulo || "";
  const coverHtml = cover ? '<figure><img src="../' + cover.path + '" alt="' +
    escape(article.featuredImage?.node?.altText || "") + '"><figcaption>' +
    escape(plain(article.featuredImage?.node?.caption)) + "</figcaption></figure>" : "";
  return '<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src \'self\' data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">' +
    '<title>' + escape(title) + '</title><style>body{max-width:780px;margin:2rem auto;padding:0 1rem;font:18px/1.6 Georgia,serif}img{max-width:100%;height:auto}figure{margin:1rem 0}figcaption{font-size:.85em}table{max-width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:.3em}h1{line-height:1.15}</style></head><body><article>' +
    '<header><p>' + escape(kicker) + '</p><h1>' + escape(title) + '</h1><p>' +
    escape(author) + " | " + escape(article.date) + '</p><p><a href="' + escape(article.url) +
    '">Publicação original</a></p></header>' + coverHtml + body + '</article></body></html>';
}

export function ExportadorEditorial({ cultura = false }: { cultura?: boolean }) {
  const base = (cultura ? "/admin-cultura" : "/admin") + "/exportacao-editorial/dados";
  const [to, setTo] = useState(() => lisbonDay(new Date()));
  const [from, setFrom] = useState(() => lisbonDay(new Date(Date.now() - (cultura ? 13 : 6) * 86400000)));
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [summary, setSummary] = useState("");
  const [controller, setController] = useState<AbortController | null>(null);

  async function run() {
    if (busy || !validRange(from, to)) return;
    setBusy(true); setError(""); setSummary(""); setStatus("A consultar o inventário…");
    const abort = new AbortController(); setController(abort);
    const signal = abort.signal;
    const entries: Entry[] = [], rows: Inventory[] = [], warnings: string[] = [];
    const byUrl = new Map<string, Asset>(), byHash = new Map<string, Asset>();
    let total = 0;
    function add(name: string, data: string | Uint8Array<ArrayBuffer>) {
      const bytes = typeof data === "string" ? new Uint8Array(enc.encode(data)) : data;
      total += bytes.byteLength;
      if (total > MAX_ZIP_BYTES) throw new Error("Arquivo excede 450 MiB. Escolha um intervalo mais curto.");
      entries.push({ name, bytes });
    }
    function json(name: string, data: unknown) { add(name, JSON.stringify(data, null, 2)); }
    async function download(url: string): Promise<Asset> {
      const existing = byUrl.get(url); if (existing) return existing;
      const res = await endpoint(base, { kind: "asset", url }, signal);
      const mime = (res.headers.get("content-type") || "").split(";")[0];
      if (!MIME_EXT[mime]) throw new Error("Formato de imagem não reconhecido.");
      const bytes = new Uint8Array(await res.arrayBuffer());
      if (!bytes.length) throw new Error("Imagem vazia.");
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))).map(b => b.toString(16).padStart(2, "0")).join("");
      const duplicate = byHash.get(hash);
      const a = duplicate || { path: "imagens/" + hash + "." + MIME_EXT[mime], sha256: hash, bytes: bytes.length, mime, source: url };
      if (!duplicate) { add(a.path, bytes); byHash.set(hash, a); }
      byUrl.set(url, a);
      return a;
    }
    async function image(urls: string[], label: string): Promise<Asset | null> {
      for (const url of urls) {
        try {
          const a = await download(url);
          if (url !== urls[0]) warnings.push(label + ": utilizada uma variante da imagem: " + url);
          return a;
        } catch (e) {
          if (signal.aborted || (e instanceof Error && e.message.startsWith("Arquivo excede"))) throw e;
        }
      }
      warnings.push(label + ": imagem não recuperada. " + (urls.join(" | ") || "Sem URL."));
      return null;
    }
    try {
      const source = await inventory(base, from, to, signal);
      const storySlugs = new Set(source.stories.map(s => s.slug));
      const posts = source.items.filter(p => !storySlugs.has(p.slug));
      const totalArticles = posts.length + source.stories.length;
      let done = 0;
      for (const p of posts) {
        signal.throwIfAborted();
        setStatus("Artigo " + (done + 1) + " de " + totalArticles + ": " + p.slug);
        const key = safeName(String(p.databaseId) + "-" + p.slug);
        let a: Article;
        try {
          const result = await (await endpoint(base, { kind: "article", id: String(p.databaseId) }, signal)).json();
          a = result.article;
          if (!a || a.databaseId !== p.databaseId || a.slug !== p.slug || a.date !== p.date ||
              typeof a.content !== "string" || !a.content.trim()) throw new Error("Publicação alterada ou vazia.");
        } catch (e) {
          if (signal.aborted) throw e;
          warnings.push(p.url + ": texto integral não recuperado.");
          rows.push({ id: String(p.databaseId), title: plain(p.title) || p.slug, author: p.author?.node?.name || "", date: p.date, dateGmt: p.dateGmt || "",
            modified: "", categories: (p.categories?.nodes || []).map(x => x.name).join(" | "), tags: "", url: p.url, file: "", status: "TEXTO EM FALTA" });
          done++; continue;
        }
        const refs: Record<string, unknown>[] = [];
        const t = template(a.content);
        safeDocument(t, a.url);
        let cover: Asset | null = null;
        const featured = a.featuredImage?.node;
        if (featured?.sourceUrl) {
          cover = await image(candidates(featured.sourceUrl, featured.srcSet), a.url + " (capa)");
          refs.push({ type: "featured", ...featured, asset: cover });
        }
        const imgElements = Array.from(t.content.querySelectorAll("img"));
        const seen = new Set<string>();
        let coverDuplicated = false;
        for (const img of imgElements) {
          const figure = img.closest("figure");
          const caption = figure?.querySelector("figcaption")?.innerHTML || "";
          const raw = img.getAttribute("data-src") || img.getAttribute("src");
          const srcset = img.getAttribute("data-srcset") || img.getAttribute("srcset");
          const linked = img.closest("a")?.getAttribute("href");
          const picture = img.closest("picture");
          const sources = Array.from(picture?.querySelectorAll("source") || []).flatMap(s => candidates(null, s.getAttribute("srcset")));
          const urls = Array.from(new Set([
            ...(linked && /\.(?:jpe?g|png|webp|gif|avif|tiff?)(?:[?#]|$)/i.test(linked) ? candidates(linked) : []),
            ...candidates(raw, srcset), ...sources,
          ]));
          const asset = await image(urls, a.url + " (imagem " + (refs.length + 1) + ")");
          refs.push({ type: "inline", original: raw, candidates: urls, alt: img.getAttribute("alt"), captionHtml: caption, asset });
          picture?.querySelectorAll("source").forEach(s => s.remove());
          ["srcset", "sizes", "data-srcset", "data-src", "loading"].forEach(x => img.removeAttribute(x));
          if (asset) {
            img.setAttribute("src", "../" + asset.path);
            if (asset.sha256 === cover?.sha256) coverDuplicated = true;
            if (seen.has(asset.sha256)) {
              // Preserve any distinct caption in the reading copy, while
              // storing the original HTML and every occurrence in JSON.
              img.remove();
            }
            seen.add(asset.sha256);
          } else {
            img.removeAttribute("src");
            const note = document.createElement("span");
            note.textContent = " [Imagem em falta: " + (img.getAttribute("alt") || raw || "") + "] ";
            img.after(note);
          }
        }
        const interactive = Array.from(t.content.querySelectorAll("[data-infografia]")).map(el => {
          const slug = el.getAttribute("data-infografia")?.trim() || "";
          const info = Object.prototype.hasOwnProperty.call(source.infografias, slug) ? source.infografias[slug] : undefined;
          const url = info?.url || SITE + "/infografias/" + encodeURIComponent(slug);
          const link = document.createElement("a");
          link.textContent = info?.title || "Infografia interactiva";
          link.href = url; el.append(link);
          warnings.push(a.url + ": infografia interactiva requer captura para impressão: " + url);
          return { slug, title: info?.title, url };
        });
        if (a.categories?.pageInfo?.hasNextPage || a.tags?.pageInfo?.hasNextPage)
          warnings.push(a.url + ": taxonomias excedem 100 entradas.");
        if (!a.dateGmt) warnings.push(a.url + ": hora GMT de publicação indisponível.");
        const htmlPath = "artigos/" + key + ".html";
        add(htmlPath, documentHtml(a, t.innerHTML, coverDuplicated ? null : cover));
        json("originais/" + key + ".json", { ...a, media: refs, interactive, sourceHtmlPreserved: true });
        rows.push({ id: String(a.databaseId), title: plain(a.title), author: a.author?.node?.name || "",
          date: a.date, dateGmt: a.dateGmt || "", modified: a.modified || "",
          categories: (a.categories?.nodes || []).map(x => x.name).join(" | "),
          tags: (a.tags?.nodes || []).map(x => x.name).join(" | "), url: a.url, file: htmlPath, status: "TEXTO INTEGRAL" });
        done++;
      }
      for (const s of source.stories) {
        const key = "historia-" + safeName(s.slug);
        const cover = s.cover ? await image(candidates(s.cover.src), s.url + " (capa)") : null;
        json("originais/" + key + ".json", { ...s, coverAsset: cover });
        rows.push({ id: key, title: s.title, author: s.author, date: s.publishedAt, dateGmt: "",
          modified: "", categories: "", tags: "", url: s.url, file: "", status: "HISTÓRIA DO REPOSITÓRIO — CORPO A RECUPERAR" });
        warnings.push(s.url + ": história do repositório, metadados apenas; recuperar o corpo na publicação.");
      }
      setStatus("A recuperar os materiais publicitários…");
      add("publicidade/logotipo.svg", editorialLogo);
      const books = [];
      for (const b of editorialBooks) {
        const asset = await image([b.cover], b.title);
        books.push({ ...b, asset });
      }
      json("publicidade/livros.json", { books, shop: editorialShop, note: "Ligações e condições comerciais a confirmar na loja na data de publicação." });
      setStatus("A conferir o inventário e a criar o ZIP…");
      const check = await inventory(base, from, to, signal, source.cutoff);
      const signature = (list: List) => JSON.stringify([
        list.items.map(p => [p.databaseId,p.slug,p.date,p.dateGmt]).sort((a,b) => String(a[0]).localeCompare(String(b[0]))),
        list.stories.map(s => [s.slug,s.publishedAt]).sort(),
      ]);
      if (signature(source) !== signature(check))
        throw new Error("O inventário mudou durante a recolha. Repita a exportação para evitar omissões.");
      if (rows.length !== totalArticles) throw new Error("Inventário não reconciliado.");
      const cols = ["id","title","author","date","dateGmt","modified","categories","tags","url","file","status"] as const;
      add("inventario.csv", "\ufeff" + cols.join(";") + "\r\n" + rows.map(row => cols.map(k => csvCell(row[k])).join(";")).join("\r\n"));
      json("inventario.json", rows);
      const report = { from, to, cutoffUtc: source.cutoff, cutoffLisbon: new Date(source.cutoff).toLocaleString("pt-PT",{timeZone:"Europe/Lisbon"}),
        articles: totalArticles, fullTexts: rows.filter(r => r.status === "TEXTO INTEGRAL").length,
        uniqueImages: byHash.size, exactImageDeduplication: true, visualDeduplication: false,
        warningCount: warnings.length, warnings, complete: warnings.length === 0,
        note: "Foram recolhidas todas as categorias. A selecção de Cultura, música, teatro e outras rubricas compete à edição. Os originais JSON preservam o HTML da fonte, as legendas e os metadados disponíveis. A cópia HTML é adaptada para leitura local. Não foram geradas capturas de infografias nem verificados preços comerciais." };
      json("relatorio.json", report);
      add("LEIA-ME.txt", "PÁGINA UM — Exportação editorial\n\n" + report.cutoffLisbon + " (Lisboa)\n" +
        "Artigos: " + totalArticles + " | Textos integrais: " + report.fullTexts + " | Imagens únicas: " + byHash.size +
        "\nAvisos: " + warnings.length + "\n\nConsultar inventario.csv e relatorio.json. " + report.note +
        "\n\n" + warnings.join("\n"));
      const blob = buildZip(entries);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = (cultura ? "Pagina_UM_Cultura_Exportacao_" : "Pagina_UM_Exportacao_") + from + "_" + to + (warnings.length ? "_COM_AVISOS" : "") + ".zip";
      document.body.append(link); link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setSummary(totalArticles + " publicações · " + report.fullTexts + " textos integrais · " + byHash.size + " imagens únicas · " + warnings.length + " avisos.");
      setStatus(warnings.length ? "ZIP preparado com avisos. Consulte relatorio.json antes de paginar." : "ZIP preparado sem falhas de recolha detectadas.");
    } catch (e) {
      setError(signal.aborted ? "Exportação cancelada." : e instanceof Error ? e.message : "Não foi possível exportar.");
      setStatus("");
    } finally { setBusy(false); setController(null); }
  }

  return <section className="mt-6 bg-white border border-gray-200 rounded-md p-5 space-y-4">
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <label className="block text-sm font-medium">Data inicial
        <input type="date" disabled={busy} value={from} onChange={e => setFrom(e.target.value)} className="mt-1 block w-full border border-gray-300 rounded p-2" />
      </label>
      <label className="block text-sm font-medium">Data final (inclusive)
        <input type="date" disabled={busy} value={to} onChange={e => setTo(e.target.value)} className="mt-1 block w-full border border-gray-300 rounded p-2" />
      </label>
    </div>
    <p className="text-sm text-stone-600">Máximo de 31 dias por exportação. Inclui todas as categorias e apenas publicações públicas. O fecho usa a hora de Lisboa. Mantenha esta página aberta durante a recolha.</p>
    <div className="flex flex-wrap gap-3">
      <button type="button" disabled={busy || !validRange(from,to)} onClick={run} className="bg-primary hover:bg-primary-dark disabled:opacity-50 text-white px-4 py-2 rounded font-medium">Descarregar ZIP editorial</button>
      {busy && <button type="button" onClick={() => controller?.abort()} className="border border-gray-300 px-4 py-2 rounded">Cancelar</button>}
    </div>
    {status && <p role="status" className="text-sm">{status}</p>}
    {summary && <p className="text-sm font-medium">{summary}</p>}
    {error && <p role="alert" className="text-primary-dark text-sm">{error}</p>}
  </section>;
}
