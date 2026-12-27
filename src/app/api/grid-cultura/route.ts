import { culturaMagazineLayout } from "@/utils/culturaMagazineLayout";
import { revalidatePath, revalidateTag } from "next/cache";
import {
  loadGridStateLocal,
  saveGridStateLocal,
} from "@/services/local-storage";
import { isDevelopment } from "@/services/config";
import { entry, saveRevision } from "@/services/edition-store";
import { deskAuth } from "@/revistas/desk";
import { isGrid } from "@/services/front-page";

const STORAGE_FILENAME = "grid-state-cultura.json";
const STORAGE_KEY = "grid-state-cultura";
const CACHE_TAG = "cultura-grid";

export async function POST(request: Request) {
  if (!isDevelopment && deskAuth(request.headers, "cultura") !== "ok")
    return Response.json({ error: "Access denied" }, { status: 403 });
  const gridState = await request.json().catch(() => null);
  if (!isGrid(gridState)) return Response.json({ error: "Invalid layout" }, { status: 400 });
  try {
    let revision: string | null = "";
    if (isDevelopment) await saveGridStateLocal(gridState, STORAGE_FILENAME);
    else {
      const expected = request.headers.get("X-Grid-Revision");
      if (!expected) return Response.json({ error: "Refresh editor" }, { status: 409 });
      revision = await saveRevision(STORAGE_KEY, expected, JSON.stringify(gridState));
      if (!revision) return Response.json({ error: "Layout changed" }, { status: 409 });
    }
    revalidateTag(CACHE_TAG);
    revalidatePath("/cultura");
    return Response.json({ revalidated: true, revision });
  } catch {
    return Response.json({ error: "Failed to save layout" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const row = isDevelopment ? null : await entry(STORAGE_KEY);
    const grid = isDevelopment ? await loadGridStateLocal(STORAGE_FILENAME)
      : row && JSON.parse(row.value);
    if (!isGrid(grid)) throw Error("No saved layout");
    return Response.json(culturaMagazineLayout(grid), {
      headers: { "Cache-Control": "private, no-store", "X-Grid-Revision": row?.revision ?? "" },
    });
  } catch {
    return Response.json({ error: "Layout unavailable" }, { status: 503 });
  }
}
