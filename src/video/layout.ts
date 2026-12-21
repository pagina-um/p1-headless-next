import type { Block, GridState, StaticBlock } from "@/types";
import { STATIC_BLOCKS } from "@/constants/blocks";

export function isVideoBlock(block: Block) {
  return block.blockType === "static" && block.type === "videoDestaque";
}

export function newVideoBlock(blocks: Block[]): StaticBlock {
  const { title, content, defaultSize } = STATIC_BLOCKS.videoDestaque;
  const bottom = blocks.reduce(
    (end, { gridPosition: p }) => Math.max(end, p.y + p.height),
    0
  );
  return {
    uId: "p1-video-destaque",
    blockType: "static",
    type: "videoDestaque",
    title,
    content,
    mobilePriority: null,
    gridPosition: { x: 0, y: bottom, ...defaultSize },
  };
}

// Read legacy layouts without writing to storage. The next explicit save
// persists the version even when the editor has removed the video.
export function withVideoBlock(grid: GridState): GridState {
  if (grid.videoBlockVersion === 1) return grid;
  const next: GridState = { ...grid, videoBlockVersion: 1 };
  if (!grid.blocks.length || grid.blocks.some(isVideoBlock)) return next;

  const video = newVideoBlock(grid.blocks);
  const magazine = grid.blocks.find(
    (b) => b.blockType === "static" && b.type === "revistaSemanal"
  );
  if (!magazine) return { ...next, blocks: [...grid.blocks, video] };

  const { x, y, width, height } = magazine.gridPosition;
  const boundary = y + height;
  // The old layout extended the last magazine row by 192px, exactly
  // three 48px rows with 16px gaps. Preserve the adjacent cards' bounds.
  const extra = video.gridPosition.height;
  video.gridPosition = { x, y: boundary, width, height: extra };
  const blocks = grid.blocks.map((block) => {
    const p = block.gridPosition;
    if (block === magazine || p.y + p.height < boundary) return block;
    const gridPosition =
      p.y >= boundary
        ? { ...p, y: p.y + extra }
        : { ...p, height: p.height + extra };
    return { ...block, gridPosition };
  });
  return { ...next, blocks: [...blocks, video] };
}
