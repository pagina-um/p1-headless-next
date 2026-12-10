import {
  GET_POSTS_BY_CATEGORY,
  getCategoryBlockPosts,
  getClient,
} from "@/services/wp-graphql";
import { SPECIAL_CATEGORIES } from "@/constants/categories";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
} from "./carousel";
import { CategoryBlockProps } from "../blocks/CategoryBlock.server";
import { CategoryBlockHeader } from "../blocks/CategoryBlockHeader";
import { CustomPostFields } from "@/types";
import Image from "next/image";
import { titleCaseExceptForSomeWords } from "@/utils/utils";
import { twMerge } from "tailwind-merge";
import { GRID_COLUMNS } from "@/constants/blocks";

export interface CategoryCarouselProps extends CategoryBlockProps {
  cardsPerView?: number;
  className?: string;
  totalPosts?: number;
}

export async function CategoryCarouselServer({
  block,
  cardsPerView = 3,
  className = "",
  totalPosts = 12,
  excludePostIds = [],
}: CategoryCarouselProps) {
  const { data, error } = await getClient().query(GET_POSTS_BY_CATEGORY, {
    categoryId: block.wpCategoryId,
    sameCategoryIdAsString: block.wpCategoryId.toString(),
    postsPerPage: totalPosts,
    excludePostIds,
    includeCorpusHighlight: block.wpCategoryId === SPECIAL_CATEGORIES.CORPUS,
  });
  // Throw instead of rendering an inline error: a swallowed error is cached by
  // Next.js as a valid render and served until the next manual purge.
  if (error) {
    throw new Error(
      `Failed to load carousel posts for category ${block.wpCategoryId}: ${error.message}`,
      { cause: error }
    );
  }
  const posts = getCategoryBlockPosts(data, totalPosts);
  const category = data?.category;
  return (
    <div className={`relative ${className}`}>
      <CategoryBlockHeader
        title={block.wpCategoryName}
        link={`/cat/${category?.slug}`}
      />
      <Carousel
        opts={{
          align: "start",
          loop: true,
          skipSnaps: false,
          slidesToScroll: 1,
          breakpoints: {
            "(max-width: 768px)": { align: "center" },
          },
        }}
        className="w-full"
      >
        <CarouselContent className="-ml-2 md:-ml-4">
          {posts.map((post, index) => {
            const { antetitulo }: CustomPostFields = post.postFields as any;
            return (
              <CarouselItem
                key={post.id}
                className={`pl-2 md:pl-4 basis-1/2 md:basis-1/${cardsPerView}`}
              >
                {" "}
                <div
                  style={
                    {
                      height: `${block.gridPosition.height * 60 - 40}px`,
                    } as React.CSSProperties
                  }
                  className={twMerge(
                    "relative overflow-hidden rounded-lg group"
                  )}
                >
                  {post.featuredImage?.node?.sourceUrl && (
                    <Image
                      src={post.featuredImage.node.sourceUrl}
                      alt={post.featuredImage.node.altText || ""}
                      fill
                      sizes={`(max-width: 768px) 50vw, ${100 / cardsPerView}vw`}
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                      priority={index < 2}
                    />
                  )}
                  {antetitulo && antetitulo?.length > 0 && (
                    <div className="absolute top-2 pt-0 left-3 text-white">
                      <h3 className="font-sans text-sm mb-2 line-clamp-5 leading-[0.01rem]  inline  font-extrabold tracking-tighter  bg-primary-dark">
                        &nbsp;&nbsp; {titleCaseExceptForSomeWords(antetitulo)}{" "}
                        &nbsp;&nbsp;
                      </h3>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent">
                    <div className="absolute bottom-0 p-4 pt-0 text-white">
                      <h3 className="font-serif text-lg  mb-2 line-clamp-5 leading-5 ">
                        {post.title}
                      </h3>
                    </div>
                  </div>
                  <a href={post.uri!} aria-label={post.title || undefined} className="absolute inset-0" />
                </div>
              </CarouselItem>
            );
          })}
        </CarouselContent>
        {block.gridPosition.width === GRID_COLUMNS && (
          <>
            <CarouselPrevious className="hidden md:flex" />
            <CarouselNext className="hidden md:flex" />
          </>
        )}
      </Carousel>
    </div>
  );
}
