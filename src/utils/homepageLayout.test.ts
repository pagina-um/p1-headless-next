import type { GridState, StaticBlock } from "@/types";
import { homepageLayout, newCulturaBlock, newCulturaFacebookBlock } from "./homepageLayout";
import { newVideoBlock } from "@/video/layout";

function item(
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  type: StaticBlock["type"] = "newsletter"
): StaticBlock {
  return {
    uId: id,
    title: "",
    content: "",
    blockType: "static",
    type,
    mobilePriority: null,
    gridPosition: { x, y, width, height },
  };
}
const left = item("lead", 0, 0, 7, 7);
const mag = item("magazine", 7, 0, 3, 4, "revistaSemanal");
const video = {
  ...newVideoBlock([]),
  gridPosition: { x: 7, y: 4, width: 3, height: 3 },
};
const lower = item("next", 0, 7, 10, 5);
const grid: GridState = {
  blocks: [lower, video, mag, left],
  createdAt: "",
  videoBlockVersion: 1,
  culturaFacebookBlockVersion: 1,
};

it("places the compact Cultura link under the right column exactly once", () => {
  const result = homepageLayout(grid);
  const card = result.blocks.find(
    (b) => b.blockType === "static" && b.type === "culturaBanner"
  );
  expect(card?.gridPosition).toEqual({ x: 7, y: 7, width: 3, height: 2 });
  expect(result.blocks.map((b) => b.gridPosition.y)).toEqual([9, 4, 0, 0, 7]);
  expect(result.blocks[3].gridPosition.height).toBe(9);
  expect(result.blocks[1]).toEqual(video);
  expect(grid.blocks[0].gridPosition.y).toBe(7);
  expect(homepageLayout(result)).toBe(result);
});

it("respects saved changes, removal, an older Cultura block and an empty grid", () => {
  const first = homepageLayout(grid);
  const edited = {
    ...newCulturaBlock(first.blocks),
    mobilePriority: 12,
    gridPosition: { x: 1, y: 31, width: 4, height: 1 },
  };
  const moved = { ...first, blocks: [edited, mag] };
  expect(homepageLayout(moved)).toEqual(moved);
  expect(homepageLayout({ ...moved, blocks: [mag] }).blocks).toEqual([mag]);
  expect(homepageLayout({ ...grid, blocks: [edited, mag] }).blocks).toEqual([
    edited,
    mag,
  ]);
  expect(homepageLayout({ blocks: [], createdAt: "" }).blocks).toEqual([]);
});

it("supports a legacy magazine layout and a pre-existing gap under the video", () => {
  const old = homepageLayout({
    blocks: [mag, item("lead", 0, 0, 7, 4), item("below", 0, 4, 10, 3)],
    createdAt: "",
    culturaFacebookBlockVersion: 1,
  });
  expect(old.blocks.map((b) => b.gridPosition.y)).toEqual([0, 0, 9, 4, 7]);
  const free = homepageLayout({ ...grid, blocks: [left, mag, video] });
  expect(free.blocks[0]).toEqual(left);
  expect(free.blocks[3].gridPosition).toEqual({
    x: 7,
    y: 7,
    width: 3,
    height: 2,
  });
});

it("adds a separate Facebook block in a free slot without altering the existing layout", () => {
  const original = homepageLayout(grid);
  const legacy: GridState = { ...original, culturaFacebookBlockVersion: undefined };
  const migrated = homepageLayout(legacy);
  const card = migrated.blocks[migrated.blocks.length - 1];
  expect(card).toMatchObject({
    uId: "p1-cultura-facebook",
    type: "culturaFacebook",
    gridPosition: { x: 7, y: 14, width: 3, height: 2 },
  });
  expect(migrated.blocks.slice(0, -1)).toEqual(original.blocks);
  expect(homepageLayout(migrated)).toBe(migrated);
  const removed = { ...migrated, blocks: original.blocks };
  expect(homepageLayout(removed)).toBe(removed);
  expect(newCulturaFacebookBlock(removed.blocks)).toEqual(card);
  const moved = { ...card, gridPosition: { x: 0, y: 24, width: 4, height: 1 } };
  const withMoved = { ...legacy, blocks: [...original.blocks, moved] };
  expect(homepageLayout(withMoved).blocks).toEqual(withMoved.blocks);
});

it("uses the available space immediately below the existing culture banner", () => {
  const original = homepageLayout({ ...grid, blocks: [left, mag, video] });
  expect(newCulturaFacebookBlock(original.blocks).gridPosition).toEqual(
    { x: 7, y: 9, width: 3, height: 2 }
  );
});
