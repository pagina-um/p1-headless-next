import {
  culturaMagazineLayout,
  newCulturaMagazine,
} from "./culturaMagazineLayout";
import type { GridState } from "@/types";

const original: GridState = {
  createdAt: "2026-12-21",
  blocks: [
    [0, 0, 6, 6],
    [6, 0, 4, 6],
    [0, 6, 6, 5],
    [6, 6, 4, 6],
  ].map(([x, y, width, height], i) => ({
    uId: String(i),
    blockType: "static",
    type: "donation",
    title: "",
    content: "",
    mobilePriority: null,
    gridPosition: { x, y, width, height },
  })),
};

it("reserves the top right without overlapping or mutating the saved layout", () => {
  const next = culturaMagazineLayout(original);
  expect(next.blocks).toHaveLength(5);
  expect(next.blocks[4].gridPosition).toEqual({
    x: 6,
    y: 0,
    width: 4,
    height: 4,
  });
  expect(original.blocks[0].gridPosition.height).toBe(6);
  for (let i = 0; i < next.blocks.length; i++) {
    const a = next.blocks[i].gridPosition;
    for (const { gridPosition: b } of next.blocks.slice(i + 1)) {
      expect(
        a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y
      ).toBe(true);
    }
  }
});

it("respects manual placement, removal and re-addition", () => {
  const next = culturaMagazineLayout(original);
  expect(culturaMagazineLayout(next)).toBe(next);
  next.blocks.pop();
  expect(culturaMagazineLayout(next).blocks).toHaveLength(4);
  const magazine = newCulturaMagazine(next.blocks);
  next.blocks.push(magazine);
  expect(culturaMagazineLayout(next).blocks[4].gridPosition.y).toBe(16);
});
