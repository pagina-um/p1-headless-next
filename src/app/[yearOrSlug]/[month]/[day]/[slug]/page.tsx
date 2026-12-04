import { Suspense } from "react";
import type { HTMLReactParserOptions } from "html-react-parser";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { PostHeader } from "@/components/post/PostHeader";
import { PostFooter } from "@/components/post/PostFooter";
import { PostLoadingUI } from "@/components/post/PostLoadingUi";
import {
  GET_LATEST_POSTS_FOR_STATIC_GENERATION,
  GET_POST_BY_SLUG,
  getClient,
} from "@/services/wp-graphql";
import { PostContent } from "@/components/post/PostContent";
import { getArticleParserOptions } from "@/infografias/articleImages";
import { defaultMetadata, makeMetadataObject } from "@/utils/metadata";
import SocialShare from "@/components/post/SocialShare";
import { ArticleSupportModal } from "@/components/post/ArticleSupportModal";
import { ArticlePlayer, ArticleAudio } from "@/components/post/ArticlePlayer";
import { getTTSMetadata } from "@/services/tts-cache";
import { FEATURES } from "@/config/features";
import { getHistoria, HISTORIAS, historiaParams } from "@/historias/registry";
import { HistoriaArticle } from "@/components/historias/HistoriaArticle";

export interface PostPageProps {
  params: Promise<{
    yearOrSlug: string;
    month: string;
    day: string;
    slug: string;
  }>;
}

export async function getPostBySlug(slug: string) {
  const { data, error } = await getClient().query(GET_POST_BY_SLUG, {
    slug,
  });
  return { data, error };
}

export type PostBySlugData = NonNullable<
  Awaited<ReturnType<typeof getPostBySlug>>
>;

export async function generateMetadata({
  params,
}: PostPageProps): Promise<Metadata> {
  const { slug, day, month, yearOrSlug: year } = await params;

  const historia = getHistoria(slug);
  if (historia) {
    const url = `https://paginaum.pt/${year}/${month}/${day}/${slug}`;
    const image = historia.cover
      ? [{ url: `https://paginaum.pt${historia.cover.src}`, alt: historia.cover.alt }]
      : undefined;
    return {
      title: historia.title,
      description: historia.lede,
      openGraph: {
        title: historia.title,
        description: historia.lede,
        type: "article",
        publishedTime: historia.publishedAt,
        authors: [historia.author],
        images: image,
        url,
      },
      twitter: {
        card: "summary_large_image",
        title: historia.title,
        description: historia.lede,
        images: image?.map((i) => i.url),
      },
      alternates: { canonical: url },
    };
  }

  const { data, error } = await getPostBySlug(slug);

  if (!data?.postBy || !data?.postBy.title || error) {
    return defaultMetadata;
  }

  return makeMetadataObject(data, year, month, day, slug);
}

export async function generateStaticParams() {
  const { data, error } = await getClient().query(
    GET_LATEST_POSTS_FOR_STATIC_GENERATION,
    { first: 50 }
  );

  // Fail the build rather than silently prerendering nothing. Swallowing this
  // turned a backend blip into "no posts were generated", which looks identical
  // to a successful build.
  if (error) {
    throw new Error(
      `Failed to load posts for static generation: ${error.message}`,
      { cause: error }
    );
  }

  // Stories written in the repository (src/historias) share this route.
  const historias = HISTORIAS.map(historiaParams);

  const posts = (data?.posts?.edges ?? []).flatMap((edge) => {
    if (!edge.node.date) {
      return [];
    }
    const date = new Date(edge.node.date);
    return [
      {
        // The segment is [yearOrSlug], shared with the WordPress page route.
        // Returning `year` here matched nothing, so no article was ever
        // prerendered at build time.
        yearOrSlug: date.getFullYear().toString(),
        month: (date.getMonth() + 1).toString().padStart(2, "0"),
        day: date.getDate().toString().padStart(2, "0"),
        slug: edge.node.slug,
      },
    ];
  });

  return [...historias, ...posts];
}

/**
 * Resolve TTS audio for the article at render time. This page is ISR-cached
 * for an hour, so the KV store sees one read per article per hour instead of
 * one per page view (the client used to call /api/tts on every mount, which
 * exhausted the Upstash daily quota). A KV failure must never take the
 * article down, so it degrades to "no player".
 */
async function getArticleAudio(postId: number): Promise<ArticleAudio | null> {
  if (!FEATURES.TTS_ENABLED) return null;
  try {
    const metadata = await getTTSMetadata(postId);
    if (!metadata?.blobUrl) return null;
    return { url: metadata.blobUrl, durationSeconds: metadata.durationSeconds };
  } catch (error) {
    console.error(`TTS lookup failed for post ${postId}:`, error);
    return null;
  }
}

async function PostComponent({
  slug,
  options,
}: {
  slug: string;
  options?: HTMLReactParserOptions;
}) {
  const { data, error } = await getPostBySlug(slug);
  if (!data?.postBy || error) {
    notFound();
  }
  const audio = await getArticleAudio(data.postBy.databaseId);
  return (
    <>
      <article>
        <div className="max-w-4xl mx-auto px-4 py-6 md:py-12">
          <PostHeader post={data} />
          {audio && <ArticlePlayer audio={audio} />}
          <PostContent
            content={data.postBy?.content || ""}
            options={options}
            shouldInjectDonation={
              !data.postBy.categories?.nodes.some(
                (category) => category.name === "Recensões"
              )
            }
          />
          <div className="mt-8 flex justify-center flex-col mx-auto text-center items-center gap-y-2">
            {" "}
            Partilhe esta notícia nas redes sociais.{" "}
            <SocialShare
              url={"http://paginaum.pt" + (data.postBy.uri || "")}
              description=""
              title={data.postBy.title || ""}
            />
          </div>
        </div>
      </article>
    </>
  );
}

export default async function PostPage({ params }: PostPageProps) {
  const { slug } = await params;

  // A story written in the repository wins over a WordPress post with the
  // same slug, and needs no WordPress round trip.
  const historia = getHistoria(slug);
  if (historia) {
    return <HistoriaArticle historia={historia} />;
  }

  const options = await getArticleParserOptions(slug);
  const article = <PostComponent slug={slug} options={options} />;
  // An inline HTML edition must be readable before hydration, including its
  // native disclosure controls. The streamed fallback needs JS to reveal it.
  return options ? (
    article
  ) : (
    <Suspense fallback={<PostLoadingUI />}>{article}</Suspense>
  );
}

// Enable ISR with 1 hour revalidation
export const revalidate = 86400;
