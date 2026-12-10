import { graphql } from "gql.tada";
import { cachedFor, makeClient } from "@/services/wp-graphql";

const archivePage = graphql(`
  query CorpusAtlasArchive($after: String) {
    category(id: "corpus", idType: SLUG) {
      posts(first: 50, after: $after, where: {
        status: PUBLISH, orderby: { field: DATE, order: DESC }
      }) {
        nodes { title uri date author { node { name } } }
        pageInfo { endCursor hasNextPage }
      }
    }
  }
`);

// This public feed contains only the bylines, titles and links shown to readers.
const publicHeaders = { "Access-Control-Allow-Origin": "*" };

export async function GET(request: Request) {
  const after = new URL(request.url).searchParams.get("after");
  if (after !== null && !/^[A-Za-z0-9+/_=-]{1,256}$/.test(after)) {
    return Response.json({ error: "Cursor inválido." }, { status: 400, headers: publicHeaders });
  }

  const { data, error } = await makeClient().query(archivePage, { after }, cachedFor(300));
  const posts = data?.category?.posts;
  if (error || !posts || (posts.pageInfo.hasNextPage && !posts.pageInfo.endCursor)) {
    return Response.json({ error: "Arquivo temporariamente indisponível." }, {
      status: 503,
      headers: { ...publicHeaders, "Cache-Control": "no-store" },
    });
  }

  const articles = posts.nodes.flatMap(({ title, uri, date, author }) =>
    title && date && uri && /^\/\d{4}\/\d{2}\/\d{2}\/[^/?#]+\/?$/.test(uri)
      ? [{ title, date, path: uri.replace(/\/$/, ""), author: author?.node.name ?? "" }]
      : []
  );
  return Response.json({
    articles,
    next: posts.pageInfo.hasNextPage ? posts.pageInfo.endCursor : null,
  }, {
    headers: {
      ...publicHeaders,
      "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=300",
    },
  });
}
