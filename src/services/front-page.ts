import "server-only";
import { unstable_cache } from "next/cache";
import type { GridState } from "@/types";
import { homepageLayout } from "@/utils/homepageLayout";
import { loadGridStateRedis } from "./redis";
import { editionDb } from "./edition-db";

// One current row, the preceding copy and the untouched migration source.
// Never read the old layout over a newer edition after a connection error.
const schema = {
  sql: `CREATE TABLE IF NOT EXISTS p1_front_page_v1 (
    id INTEGER PRIMARY KEY CHECK(id=1), layout TEXT NOT NULL,
    original TEXT NOT NULL, previous TEXT, revision TEXT NOT NULL,
    changed_at TEXT NOT NULL
  )`,
};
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

export async function readFrontPage() {
  if (process.env.VERCEL_ENV !== "production") {
    const grid = await loadGridStateRedis();
    return { grid, revision: "" };
  }
  const [, rows] = await editionDb(schema, select);
  if (rows.length) return decode(rows[0]);

  const source = await loadGridStateRedis();
  if (!isGrid(source) || source.blocks.length === 0) throw Error("No source layout");
  const original = homepageLayout(source);
  const initial = original;
  const revision = crypto.randomUUID();
  const [, saved] = await editionDb({
    sql: `INSERT INTO p1_front_page_v1 (id,layout,original,revision,changed_at)
          VALUES (1,?,?,?,?) ON CONFLICT(id) DO NOTHING`,
    args: [JSON.stringify(initial), JSON.stringify(original), revision, new Date().toISOString()],
  }, select);
  const result = decode(saved[0]);
  if (result.revision === revision) {
    if (JSON.stringify(result.grid) !== JSON.stringify(initial)) throw Error("Front page mismatch");
    console.info("Front page copied and verified", result.grid.blocks.length);
  }
  return result;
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
