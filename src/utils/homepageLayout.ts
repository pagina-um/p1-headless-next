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

function legacyLayout(raw: GridState): GridState {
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

export function newMemoriaBlock(blocks:Block[],type:"memoriaVertical"|"memoriaHorizontal"):StaticBlock {
  const {title,content,defaultSize}=STATIC_BLOCKS[type];
  const ids=new Set(blocks.map(b=>b.uId));
  let index=1;
  while(ids.has("p1-memoria-"+index)) index++;
  const x=type==="memoriaVertical"?GRID_COLUMNS-defaultSize.width:0;
  let y=0;
  for(const {gridPosition:p} of [...blocks].sort((a,b)=>a.gridPosition.y-b.gridPosition.y)){
    if(p.x<x+defaultSize.width && p.x+p.width>x && y+defaultSize.height>p.y)
      y=Math.max(y,p.y+p.height);
  }
  return {uId:"p1-memoria-"+index,type,title,content,blockType:"static",mobilePriority:null,
    gridPosition:{x,y,...defaultSize}};
}

// Only initialise an existing front page with the right-hand video stack.
// The editor persists the version even after the last card is removed.
export function homepageLayout(raw:GridState):GridState {
  const grid=legacyLayout(raw);
  if(grid.memoriaBlockVersion===1) return grid;
  const next:GridState={...grid,memoriaBlockVersion:1};
  if(grid.blocks.some(b=>b.blockType==="static" && (b.type==="memoriaVertical"||b.type==="memoriaHorizontal"))) return next;
  const card=newMemoriaBlock(grid.blocks,"memoriaVertical");
  const {x,height}=card.gridPosition;
  const video=grid.blocks.find(b=>b.blockType==="static"&&b.type==="videoDestaque"&&
    (!b.videoSlot||b.videoSlot==="main")&&b.gridPosition.x===x);
  if(!video||video.gridPosition.y<10)return next;
  const y=video.gridPosition.y;
  // Expand the left column proportionally down to the first cross-column block.
  const boundary=Math.min(...grid.blocks.map(({gridPosition:p})=>
    p.x<x && p.x+p.width>x && p.y>=y?p.y:Infinity));
  const top=Math.min(y,...grid.blocks.map(({gridPosition:p})=>
    p.x+p.width<=x && p.y<=y && p.y+p.height>y?p.y:Infinity));
  const mapRow=(r:number)=>r<=top?r:r>=boundary?r+height:
    r+Math.round(height*(r-top)/(boundary-top));
  if(!Number.isFinite(boundary)||boundary<=y||grid.blocks.some(({gridPosition:p})=>
    p.x+p.width>x && p.y<y && p.y+p.height>y)) return {...next,blocks:[...grid.blocks,card]};
  const blocks=grid.blocks.map(block=>{
    const p=block.gridPosition;
    if(p.x+p.width<=x){
      const start=mapRow(p.y);
      return {...block,gridPosition:{...p,y:start,height:mapRow(p.y+p.height)-start}};
    }
    return p.y<y?block:{...block,gridPosition:{...p,y:p.y+height}};
  });
  card.gridPosition.y=y;
  return {...next,blocks:[...blocks,card]};
}
