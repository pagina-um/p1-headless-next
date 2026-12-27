import { homepageLayout } from "@/utils/homepageLayout";
import { revalidatePath, revalidateTag } from "next/cache";
import {
  loadGridStateLocal,
  saveGridStateLocal,
} from "@/services/local-storage";
import { isDevelopment } from "@/services/config";
import { isGrid, readFrontPage, saveFrontPage } from "@/services/front-page";
import { editorialExportAuth, editorialExportDenied } from "@/services/editorial-export-auth";
import { FEATURES } from "@/config/features";
import { sortBlocksZigzagThenMobilePriority } from "@/utils/sorting";
import { GridState, StoryBlock } from "@/types";
import { getTTSMetadata, acquireTTSBatchLock } from "@/services/tts-cache";
import { start } from "workflow/api";
import { ttsBatchWorkflow } from "../tts/workflow";

export async function POST(request: Request) {
  const auth = editorialExportAuth(request.headers);
  if (auth !== "ok") return editorialExportDenied(auth);
  const gridState = await request.json().catch(() => null);
  if (!isGrid(gridState)) {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  try {
    let revision: string | null = "";
    if (isDevelopment) {
      await saveGridStateLocal(gridState);
    } else {
      const expected = request.headers.get("X-Grid-Revision");
      if (!expected) return Response.json({ error: "Refresh editor" }, { status: 409 });
      revision = await saveFrontPage(gridState, expected);
      if (!revision) return Response.json({ error: "Layout changed" }, { status: 409 });
    }

    revalidateTag("homepage-grid"); // Revalidate all fetches with this tag
    revalidatePath("/");

    if (FEATURES.TTS_ENABLED && process.env.VERCEL_ENV === "production") {
      // Audio generation is independent of the already persisted layout.
      await triggerTTSForTopArticles(gridState).catch(() => {
        console.error("Audio generation unavailable after saving grid");
      });
    }

    return Response.json({ revalidated: true, revision });
  } catch (error) {
    console.error("Failed to save grid state:", error);
    return Response.json(
      { error: "Failed to save grid state" },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const { grid, revision } = isDevelopment
      ? { grid: await loadGridStateLocal(), revision: "" }
      : await readFrontPage();
    if (!grid) throw Error("Layout unavailable");
    return Response.json(homepageLayout(grid), {
      headers: { "Cache-Control": "private, no-store", "X-Grid-Revision": revision },
    });
  } catch {
    return Response.json({ error: "Layout unavailable" }, { status: 503 });
  }
}

/**
 * Trigger TTS generation for top 5 articles.
 * Acquires a global batch lock so only one batch runs at a time,
 * ensuring sequential Cartesia API usage (no concurrent calls).
 */
async function triggerTTSForTopArticles(gridState: GridState) {
  const sorted = sortBlocksZigzagThenMobilePriority(gridState.blocks);
  const candidates = sorted
    .filter(
      (b) =>
        b.blockType === "story" &&
        (b as StoryBlock).antetituloColor !== "opiniao"
    )
    .slice(0, 6) as StoryBlock[];

  // Filter to articles that don't already have TTS
  const needsGeneration: number[] = [];
  for (const block of candidates) {
    const existing = await getTTSMetadata(block.databaseId);
    if (!existing) {
      needsGeneration.push(block.databaseId);
    }
  }

  if (needsGeneration.length === 0) return;

  // Acquire global lock — if a batch is already running, skip
  const acquired = await acquireTTSBatchLock();
  if (!acquired) return;

  const baseUrl = `https://${process.env.VERCEL_URL}`;
  const internalSecret = process.env.TTS_INTERNAL_SECRET || "";
  await start(ttsBatchWorkflow, [baseUrl, needsGeneration, internalSecret]);
}
