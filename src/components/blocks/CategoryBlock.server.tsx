import React from "react";
import { CategoryBlock as CategoryBlockType } from "../../types";
import { CategoryBlockHeader } from "./CategoryBlockHeader";
import { CategoryPostList } from "./CategoryPostList";
import { GET_POSTS_BY_CATEGORY, getCategoryBlockPosts, getClient } from "@/services/wp-graphql";
import { SPECIAL_CATEGORIES } from "@/constants/categories";

export interface CategoryBlockProps {
  block: CategoryBlockType;
  excludePostIds: string[];
}

export async function CategoryBlockServer({
  block,
  excludePostIds,
}: CategoryBlockProps) {
  const { data, error } = await getClient().query(GET_POSTS_BY_CATEGORY, {
    categoryId: block.wpCategoryId,
    sameCategoryIdAsString: block.wpCategoryId.toString(),
    postsPerPage: block.postsPerPage,
    excludePostIds,
    includeCorpusHighlight: block.wpCategoryId === SPECIAL_CATEGORIES.CORPUS,
  });
  // Throw instead of degrading to a placeholder: a swallowed error is cached by
  // Next.js as a valid render and served until the next manual purge.
  if (error) {
    throw new Error(
      `Failed to load posts for category ${block.wpCategoryId}: ${error.message}`,
      { cause: error }
    );
  }

  const posts = getCategoryBlockPosts(data, block.postsPerPage);
  const category = data?.category;

  if (!block.wpCategoryId) {
    return (
      <div className="h-full p-6 bg-white  shadow-sm border border-gray-100">
        <p className="text-gray-500 italic font-body-serif">
          Configuração de categoria inválida
        </p>
      </div>
    );
  }

  return (
    <div className="h-full p-2 px-3 bg-white shadow-sm border border-gray-100 block-content">
      <CategoryBlockHeader
        title={block.wpCategoryName}
        link={`/cat/${category?.slug}`}
      />
      <div className="space-y-4 overflow-clip h-[calc(100%-3rem)]">
        {posts.length > 0 ? (
          <CategoryPostList
            posts={posts}
            categoryId={block.wpCategoryId}
            shouldLink={true}
          />
        ) : (
          <p className="text-gray-500 italic font-body-serif">
            Ainda não existem artigos nesta categoria
          </p>
        )}
      </div>
    </div>
  );
}
