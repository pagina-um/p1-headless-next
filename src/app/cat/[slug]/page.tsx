import {
  GET_POSTS_BY_CATEGORY_SLUG, GET_CATEGORY_METADATA, GET_CORPUS_HIGHLIGHT,
  getClient, cachedFor, ARCHIVE_CACHE_SECONDS, ARCHIVE_MAX_PAGE,
} from "@/services/wp-graphql";
import Link from "next/link";
import Image from "next/image";
import Pagination from "@/components/ui/Pagination";
import { formatDate } from "@/utils/categoryUtils";
import { Calendar, User } from "lucide-react";
import { ArticleSupportModal } from "@/components/post/ArticleSupportModal";
import { Metadata } from "next";
import { notFound } from "next/navigation";

// Enable ISR with 1 hour revalidation for better caching
// First page load will be cached, subsequent pagination requests will be dynamic
export const revalidate = 86400;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; after?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { page, after } = await searchParams;
  const paginated = (Number(page) || 1) > 1 || !!after;
  const { data } = await getClient().query(GET_CATEGORY_METADATA, {
    slug,
  }, cachedFor(ARCHIVE_CACHE_SECONDS));

  const category = data?.categories?.nodes[0];
  const name = category?.name || slug;
  const description =
    category?.description || `Artigos na categoria ${name}`;

  return {
    title: name,
    description,
    openGraph: {
      title: name,
      description,
    },
    // Only the first page of an archive is worth indexing; the rest is
    // also disallowed in robots.txt.
    robots: paginated ? { index: false, follow: false } : undefined,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; after?: string }>;
}) {
  const { slug } = await params;
  const { page, after } = await searchParams;
  const currentPage = Number(page) || 1;
  if (currentPage > ARCHIVE_MAX_PAGE) notFound();
  const postsPerPage = 12; // Increased for grid layout

  const afterCursor = after ? decodeURIComponent(after) : null;

  const client = getClient();
  const cache = cachedFor(ARCHIVE_CACHE_SECONDS);
  const isCorpus = slug === "corpus";
  const featureResult = isCorpus ? await client.query(GET_CORPUS_HIGHLIGHT, {}, cache) : null;
  if (featureResult?.error) throw featureResult.error;
  const highlight = featureResult?.data?.posts?.nodes[0];
  const showHighlight = !!highlight && currentPage === 1 && !afterCursor;

  const { data, error } = await client.query(
    GET_POSTS_BY_CATEGORY_SLUG,
    {
      slug,
      postsPerPage: showHighlight ? postsPerPage - 1 : postsPerPage,
      after: afterCursor,
      excludePostIds: highlight ? [String(highlight.databaseId)] : undefined,
      // Corpus has a WordPress editorial order. Its cursors must use that same order for backdated posts.
      orderBy: isCorpus ? [{ field: "MENU_ORDER", order: "ASC" }, { field: "DATE", order: "DESC" }] : undefined,
    },
    // Cached across requests: crawlers paging the archive used to hit
    // WordPress twice per page, and the first page is the one readers see.
    cache
  );
  if (isCorpus && error) throw error;

  const category = data?.categories?.nodes[0];
  const archivePosts = data?.posts?.nodes ?? [];
  const posts = showHighlight ? [highlight, ...archivePosts] : archivePosts;
  const pageInfo = data?.posts?.pageInfo;

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-4xl font-serif font-bold mb-8 text-gray-900">
        {category?.name}
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {posts?.map((post: any, index: number) => (
          <article
            key={post.slug}
            className="bg-white rounded-lg shadow-md overflow-hidden group hover:shadow-lg transition-shadow"
          >
            <Link href={post.uri} className="block">
              {post.featuredImage?.node?.sourceUrl && (
                <div className="relative aspect-[16/9] overflow-hidden">
                  <Image
                    src={post.featuredImage.node.sourceUrl}
                    alt={post.featuredImage.node.altText || post.title}
                    fill
                    sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                    priority={index < 2}
                  />
                </div>
              )}
              <div className="p-6 pb-0">
                {post.id === highlight?.id && post.postFields?.antetitulo && (
                  <p className="mb-2 text-xs font-semibold text-primary-dark">{post.postFields.antetitulo}</p>
                )}
                <h2 className="text-xl font-serif font-bold mb-3 group-hover:text-primary transition-colors">
                  {post.title}
                </h2>
              </div>
            </Link>
            <div className="px-6 pb-6">
              <div className="flex items-center gap-4 text-sm text-gray-500">
                {post.author?.node?.name && (
                  <Link
                    href={post.author.node.slug ? `/author/${post.author.node.slug}` : "#"}
                    className="flex items-center gap-1 hover:text-primary transition-colors"
                  >
                    <User className="w-4 h-4" />
                    {post.author.node.name}
                  </Link>
                )}
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {formatDate(post.date)}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {pageInfo && (
        <Pagination
          currentPage={currentPage}
          hasNextPage={pageInfo.hasNextPage}
          basePath={`/cat/${slug}`}
          maxPage={ARCHIVE_MAX_PAGE}
          startCursor={pageInfo.startCursor}
          endCursor={pageInfo.endCursor}
        />
      )}
    </div>
  );
}
