import { STATIC_BLOCKS, GRID_COLUMNS } from "@/constants/blocks";
import type { Block, GridState, StaticBlock } from "@/types";
import { withVideoBlock } from "@/video/layout";

export function newCulturaBlock(blocks: Block[]): StaticBlock {
  const { title, content, defaultSize } = STATIC_BLOCKS.culturaBanner;
  const bottom = blocks.reduce(
    (end, { gridPosition: p }) => Math.max(end, p.y + p.height),
    0
  );
  return {
    uId: "p1-suplemento-cultura",
    blockType: "static",
    type: "culturaBanner",
    title,
    content,
    mobilePriority: null,
    gridPosition: { x: 0, y: bottom, ...defaultSize },
  };
}

// Both the public page and the editor read the same initial placement.
// Never write on read. Once saved, all edits (including removal) take precedence.
function withCulturaBlock(raw: GridState): GridState {
  const grid = withVideoBlock(raw);
  if (grid.culturaBlockVersion === 1) return grid;
  const next: GridState = { ...grid, culturaBlockVersion: 1 };
  if (
    !grid.blocks.length ||
    grid.blocks.some(
      (b) => b.blockType === "static" && b.type === "culturaBanner"
    )
  )
    return next;

  const card = newCulturaBlock(grid.blocks);
  const { width, height } = card.gridPosition;
  const x = GRID_COLUMNS - width;
  // Follow the initial right-hand stack, without coupling later moves to it.
  let y = 0;
  for (const block of [...grid.blocks].sort(
    (a, b) => a.gridPosition.y - b.gridPosition.y
  )) {
    const p = block.gridPosition;
    if (
      p.x !== x ||
      p.width !== width ||
      p.y !== y ||
      block.blockType !== "static"
    )
      continue;
    if (block.type === "revistaSemanal" || block.type === "videoDestaque")
      y += p.height;
  }
  if (!y) return { ...next, blocks: [...grid.blocks, card] };
  card.gridPosition = { x, y, width, height };
  const overlaps = grid.blocks.some(
    ({ gridPosition: p }) =>
      p.x + p.width > x && p.y < y + height && p.y + p.height > y
  );
  if (!overlaps) return { ...next, blocks: [...grid.blocks, card] };

  const blocks = grid.blocks.map((block) => {
    const p = block.gridPosition;
    if (p.y >= y) return { ...block, gridPosition: { ...p, y: p.y + height } };
    if (p.x + p.width <= x && p.y + p.height >= y) {
      return { ...block, gridPosition: { ...p, height: p.height + height } };
    }
    return block;
  });
  return { ...next, blocks: [...blocks, card] };
}

export function supportsCulturaFacebookGrid(apiEndpoint: string): boolean {
  return apiEndpoint === "/api/grid" || apiEndpoint === "/api/grid-cultura";
}

export function newCulturaFacebookBlock(blocks: Block[]): StaticBlock {
  const { title, content, defaultSize } = STATIC_BLOCKS.culturaFacebook;
  const { width, height } = defaultSize;
  const anchor = blocks.find(
    (b) => b.blockType === "static" && b.type === "culturaBanner"
  )?.gridPosition;
  const x = Math.max(0, Math.min(anchor?.x ?? GRID_COLUMNS - width, GRID_COLUMNS - width));
  let y = anchor ? anchor.y + anchor.height : blocks.reduce(
    (end, { gridPosition: p }) => Math.max(end, p.y + p.height),
    0
  );
  // Find a free slot without moving or resizing any editorial blocks.
  const sorted = [...blocks].sort((a, b) => a.gridPosition.y - b.gridPosition.y);
  for (const { gridPosition: p } of sorted) {
    if (p.x < x + width && p.x + p.width > x && p.y < y + height && p.y + p.height > y)
      y = p.y + p.height;
  }
  // Each placement needs its own React/grid identity. Preserve the first
  // block's existing ID, and allocate a free suffix for any additional copy.
  const usedIds = new Set(blocks.map(b => b.uId));
  const baseId = "p1-cultura-facebook";
  let uId = baseId;
  for (let suffix = 2; usedIds.has(uId); suffix++) {
    uId = `${baseId}-${suffix}`;
  }
  return {
    uId,
    blockType: "static",
    type: "culturaFacebook",
    title,
    content,
    mobilePriority: null,
    gridPosition: { x, y, width, height },
  };
}

export function homepageLayout(raw: GridState): GridState {
  const grid = withCulturaBlock(raw);
  if (grid.culturaFacebookBlockVersion === 2) return grid;
  // Reset the earlier automatic placement, even if an editor saved that grid.
  // From now on this block exists only when explicitly added from the catalogue.
  return {
    ...grid,
    culturaFacebookBlockVersion: 2,
    blocks: grid.blocks.filter(
      b => b.blockType !== "static" || b.type !== "culturaFacebook"
    ),
  };
}
