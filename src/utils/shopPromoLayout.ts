import { GRID_COLUMNS } from "@/constants/blocks";
import { shopPromoDefinition, type ShopPromoType } from "@/config/shopPromos";
import type { Block, StaticBlock } from "@/types";

export function newShopPromoBlock(blocks: Block[], type: ShopPromoType): StaticBlock {
  const { title, content, defaultSize } = shopPromoDefinition(type);
  const { width, height } = defaultSize;
  const bottom = blocks.reduce(
    (end, { gridPosition: p }) => Math.max(end, p.y + p.height),
    0
  );
  // Respect the selected format's dimensions; never replace or resize existing content.
  let position = { x: 0, y: bottom, width, height };
  search: for (let y = 0; y <= bottom; y++) {
    for (let x = 0; x <= GRID_COLUMNS - width; x++) {
      if (!blocks.some(({ gridPosition: p }) =>
        p.x < x + width && p.x + p.width > x &&
        p.y < y + height && p.y + p.height > y
      )) {
        position = { x, y, width, height };
        break search;
      }
    }
  }
  const ids = new Set(blocks.map(b => b.uId));
  const baseId = `p1-${type}`;
  let uId = baseId;
  for (let suffix = 2; ids.has(uId); suffix++) uId = `${baseId}-${suffix}`;
  return { uId, type, blockType: "static", title, content, mobilePriority: null, gridPosition: position };
}
