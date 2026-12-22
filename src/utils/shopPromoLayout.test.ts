import { SHOP_PROMOS, SHOP_PROMO_TYPES, SHOP_BOOKS, SHOP_URL, shopPromoDefinition, isShopPromoType } from "@/config/shopPromos";
import { STATIC_BLOCKS } from "@/constants/blocks";
import { STATIC_BLOCK_TYPES, type Block } from "@/types";
import { newShopPromoBlock } from "./shopPromoLayout";

it("registers exactly eight independent book and shop options with two orientations each", () => {
  expect(SHOP_PROMO_TYPES).toHaveLength(8);
  expect(new Set(SHOP_PROMO_TYPES).size).toBe(8);
  for (const type of SHOP_PROMO_TYPES) {
    expect(STATIC_BLOCK_TYPES).toContain(type);
    expect(isShopPromoType(type)).toBe(true);
    expect(STATIC_BLOCKS[type]).toEqual(shopPromoDefinition(type));
    const { width, height } = STATIC_BLOCKS[type].defaultSize;
    if (SHOP_PROMOS[type].orientation === "horizontal") expect(width).toBeGreaterThan(height);
    else expect(height).toBeGreaterThan(width);
  }
  expect(isShopPromoType("bookPresale")).toBe(false);
  expect(Object.values(SHOP_BOOKS).every(book => book.href.startsWith("https://paginaum.myshopify.com/products/"))).toBe(true);
  expect(SHOP_URL).toBe("https://paginaum.myshopify.com/collections/all");
});

it("places repeatable blocks at the selected size without overlaps or moving editorial content", () => {
  const initial: Block = {
    uId: "article",
    blockType: "static",
    type: "newsletter",
    title: "Existing",
    content: "",
    mobilePriority: null,
    gridPosition: { x: 0, y: 0, width: 7, height: 4 },
  };
  const blocks: Block[] = [initial];
  for (const type of [...SHOP_PROMO_TYPES, ...SHOP_PROMO_TYPES]) {
    const next = newShopPromoBlock(blocks, type);
    const p = next.gridPosition;
    expect({width:p.width,height:p.height}).toEqual(STATIC_BLOCKS[type].defaultSize);
    expect(p.x + p.width).toBeLessThanOrEqual(10);
    expect(blocks.some(b => b.uId === next.uId)).toBe(false);
    expect(blocks.some(({gridPosition:q}) =>
      q.x < p.x + p.width && q.x + q.width > p.x &&
      q.y < p.y + p.height && q.y + q.height > p.y
    )).toBe(false);
    blocks.push(next);
  }
  expect(blocks[0]).toBe(initial);
  expect(blocks).toHaveLength(17);
  const removed = blocks.filter(b => b.uId !== blocks[1].uId);
  const replacement = newShopPromoBlock(removed, SHOP_PROMO_TYPES[0]);
  expect(removed.some(b => b.uId === replacement.uId)).toBe(false);
});
