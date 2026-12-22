import { GRID_COLUMNS, STATIC_BLOCKS } from "@/constants/blocks";
import type { Block, GridState, StaticBlock } from "@/types";

export function newCulturaMagazine(blocks: Block[]): StaticBlock {
  const { title, content, defaultSize } = STATIC_BLOCKS.revistaCultura;
  const y = blocks.reduce(
    (end, { gridPosition: p }) => Math.max(end, p.y + p.height),
    0
  );
  return {
    uId: "p1-revista-cultura",
    blockType: "static",
    type: "revistaCultura",
    title,
    content,
    mobilePriority: null,
    gridPosition: { x: GRID_COLUMNS - defaultSize.width, y, ...defaultSize },
  };
}

// Read-only initial placement. A saved move or deletion always takes precedence.
export function culturaMagazineLayout(raw: GridState): GridState {
  if (raw.culturaMagazineVersion === 1) return raw;
  const next: GridState = { ...raw, culturaMagazineVersion: 1 };
  if (
    !raw.blocks.length ||
    raw.blocks.some(
      (b) => b.blockType === "static" && b.type === "revistaCultura"
    )
  )
    return next;
  const magazine = newCulturaMagazine(raw.blocks);
  const { x, height } = magazine.gridPosition;
  const lead = raw.blocks.find(
    ({ gridPosition: p }) =>
      p.x === 0 && p.y === 0 && p.width === x && p.height + height <= 12
  );
  const fits =
    lead &&
    raw.blocks.every(
      (b) =>
        b === lead ||
        b.gridPosition.y >= lead.gridPosition.height ||
        b.gridPosition.x >= x
    );
  if (!fits) return { ...next, blocks: [...raw.blocks, magazine] };
  magazine.gridPosition.y = 0;
  magazine.mobilePriority = 1;
  const blocks = raw.blocks.map((b) => {
    const p = b.gridPosition;
    return {
      ...b,
      gridPosition:
        b === lead
          ? { ...p, height: p.height + height }
          : { ...p, y: p.y + height },
    };
  });
  return { ...next, blocks: [...blocks, magazine] };
}
