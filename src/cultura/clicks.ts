import "server-only";
import { entry, increment } from "@/services/edition-store";

// The tally belongs to the homepage placement, not to a grid item or image.
const key = "p1-home-cultura-clicks-v1";

export async function readCulturaClicks() {
  const row = await entry(key);
  if (!row) return 0;
  const value = Number(row.value);
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error("Invalid Cultura counter");
  return value;
}

export async function recordCulturaClick() {
  await increment(key);
}
