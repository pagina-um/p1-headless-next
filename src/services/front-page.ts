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

// Read only the published layouts when the preview has a database binding.
// Never expose an editable revision, initialise a row or use the former store.
export async function previewGrid(kind: "grid" | "grid-cultura"): Promise<GridState> {
  if (process.env.VERCEL_ENV === "production") throw Error("Preview only");
  if (process.env.MYSQL_TURSO_DATABASE_URL && process.env.MYSQL_TURSO_AUTH_TOKEN) {
    const [rows] = await editionDb(kind === "grid" ? select : {
      sql: "SELECT v FROM p1_store_v1 WHERE k='grid-state-cultura' AND f='' AND until_ms=0"
    });
    const grid = rows.length && JSON.parse(rows[0][0]);
    if (isGrid(grid)) return grid;
    throw Error("Missing preview layout");
  }
  // An isolated sandbox has no private credentials. Fetch a published layout
  // if reachable, otherwise use the local fixture only in this sandbox.
  const res = await fetch("https://paginaum.pt/api/" + kind, {
    redirect: "error", next: { revalidate: 300 }, signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  const grid = res?.ok && await res.json().catch(() => null);
  if (isGrid(grid)) return grid;
  console.warn("Public layout inaccessible in isolated preview. Using local layout", kind);
  const { loadGridStateLocal } = await import("./local-storage");
  const local = await loadGridStateLocal(kind === "grid" ? "grid-state.json" : "grid-state-cultura.json");
  if (!isGrid(local)) throw Error("Invalid local preview layout");
  return local;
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
