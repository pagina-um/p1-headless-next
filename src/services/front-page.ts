import "server-only";
import { unstable_cache } from "next/cache";
import type { GridState } from "@/types";

import { editionDb } from "./edition-db";

const select = { sql: "SELECT layout, revision FROM p1_front_page_v1 WHERE id=1" };

export function isGrid(grid: GridState | null | undefined): grid is GridState {
  return !!grid && Array.isArray(grid.blocks) && grid.blocks.every(block =>
    !!block && typeof block.uId === "string" && !!block.gridPosition &&
    ["category", "story", "static"].includes(block.blockType)
  );
}

function decode(row: string[]) {
  const grid = JSON.parse(row[0]);
  if (!isGrid(grid) || !row[1]) throw Error("Invalid front page");
  return { grid, revision: row[1] };
}

// A preview can use only the already public grids. It never bootstraps or
// overwrites a production row and never needs the former store.
export async function previewGrid(kind: "grid" | "grid-cultura") {
  if (process.env.VERCEL_ENV === "production") throw Error("Preview only");
  const res = await fetch("https://paginaum.pt/api/" + kind, {
    redirect: "error", next: { revalidate: 300 }, signal: AbortSignal.timeout(10000),
  });
  const grid = res.ok && await res.json();
  if (!isGrid(grid)) throw Error("Preview layout unavailable");
  return grid;
}

export async function readFrontPage() {
  if (process.env.VERCEL_ENV !== "production")
    return { grid: await previewGrid("grid"), revision: "" };
  const [rows] = await editionDb(select);
  if (!rows.length) throw Error("Missing front page");
  return decode(rows[0]);
}

// Public pages retain incremental regeneration. The editor always reads fresh.
const cached = unstable_cache(readFrontPage, ["p1-front-page-v1"], {
  tags: ["homepage-grid"], revalidate: 300,
});

export async function publicFrontPage() {
  return (await cached()).grid;
}

export async function saveFrontPage(grid: GridState, expected: string) {
  if (process.env.VERCEL_ENV !== "production" || !expected || !isGrid(grid))
    throw Error("Invalid front page update");
  const revision = crypto.randomUUID();
  const [rows] = await editionDb({
    sql: `UPDATE p1_front_page_v1 SET previous=layout, layout=?, revision=?, changed_at=?
          WHERE id=1 AND revision=? RETURNING revision`,
    args: [JSON.stringify(grid), revision, new Date().toISOString(), expected],
  });
  return rows[0]?.[0] === revision ? revision : null;
}
