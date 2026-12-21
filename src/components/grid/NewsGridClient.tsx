"use client";
import type { CSSProperties } from "react";
import { useEditorVideos } from "../video/VideoEditor";
import { videoForBlock } from "@/video/layout";
import { VideoBlock } from "../video/VideoBlock";

import { Block } from "@/types";
import { NewsStoryClient } from "../blocks/NewsStory/NewsStory.client";
import { StaticBlock as StaticBlockComponent } from "../blocks/StaticBlock";
import { EmptyState } from "../ui/EmptyState";
import { CategoryBlockClient } from "../blocks/CategoryBlock.client";
import { sortBlocksZigzagThenMobilePriority } from "@/utils/sorting";
import { twMerge } from "tailwind-merge";
import { CategoryCarouselClient } from "../ui/CategoryCarousel.client";
import { useGrid } from "../ui/GridContext";

interface NewsGridProps {
  blocks: Block[];
}

// only for the preview page
export function NewsGridClient({ blocks }: NewsGridProps) {
  const videos = useEditorVideos();
  const hasContent = blocks.length > 0;
  const { allPostsIdsInStoryBlock } = useGrid();
  if (!hasContent) {
    return <EmptyState message="No content has been added to the grid yet." />;
  }

  const sortedBlocks = sortBlocksZigzagThenMobilePriority(blocks, 6);

  return (
    <div className="layout grid grid-cols-1 lg:grid-cols-10 gap-4 lg:mt-4">
      {sortedBlocks.map((block) => {
        const video = videoForBlock(block, videos);
        if (block.blockType === "static" && block.type === "videoDestaque" && !video?.enabled) return null;
        const isLandscape =
          block.gridPosition.width * 1.5 > block.gridPosition.height;
        return (
          <div
            key={block.uId}
            style={{
              "--p1-row": `${block.gridPosition.y + 1} / span ${block.gridPosition.height}`,
            } as CSSProperties}
            className={twMerge(
              "col-span-1",
              `lg:col-start-${block.gridPosition.x + 1}`,
              `lg:col-span-${block.gridPosition.width}`,
              "lg:[grid-row:var(--p1-row)]"
            )}
          >
            {block.blockType === "static" && block.type === "videoDestaque" ? (
              video && <VideoBlock video={video} preview />
            ) : block.blockType === "story" ? (
              <NewsStoryClient story={block} />
            ) : block.blockType === "category" ? (
              isLandscape ? (
                <CategoryCarouselClient
                  block={block}
                  cardsPerView={block.postsPerPage}
                  className="mt-8"
                  excludePostIds={allPostsIdsInStoryBlock}
                />
              ) : (
                <CategoryBlockClient
                  block={block}
                  excludePostIds={allPostsIdsInStoryBlock}
                />
              )
            ) : (
              <StaticBlockComponent block={block} isAdmin={false} />
            )}
          </div>
        );
      })}
    </div>
  );
}
