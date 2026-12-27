import { entry, fields, increment, saveEntry } from "@/services/edition-store";
import { unstable_cache } from "next/cache";
import "server-only";
import {
  anniversary,
  parseVideo,
  PRIMARY_SLOT,
  validSlot,
  clickField,
  type FeaturedVideo,
  type VideoSlot,
} from "./model";

export const VIDEO_TAG = "p1-home-video-v1";
const EXTRA_VIDEOS = VIDEO_TAG + "-slots";
const CLICKS = VIDEO_TAG + "-clicks";

async function primary() {
  const row = await entry(VIDEO_TAG);
  return row ? parseVideo(JSON.parse(row.value)) : anniversary;
}
const cachedPrimary = unstable_cache(primary, ["video-primary-sql"], { tags: [VIDEO_TAG], revalidate: 300 });
const slots = async () => (await fields([EXTRA_VIDEOS]))[0];
const cachedSlots = unstable_cache(slots, ["video-slots-sql"], { tags: [VIDEO_TAG], revalidate: 300 });

export async function videoSettings(fresh = false): Promise<FeaturedVideo> {
  return fresh ? primary() : cachedPrimary();
}

async function extraVideos(fresh: boolean): Promise<VideoSlot[]> {
  const raw = fresh ? await slots() : await cachedSlots();
  const items: VideoSlot[] = [];
  for (const [slot, value] of raw) {
    if (slot === PRIMARY_SLOT || !validSlot(slot)) continue;
    try {
      items.push({
        slot,
        ...parseVideo(typeof value === "string" ? JSON.parse(value) : value),
      });
    } catch {
      console.error("Invalid video slot");
    }
  }
  return items.sort((a, b) => a.title.localeCompare(b.title, "pt"));
}

export async function videoLibrary(fresh = false): Promise<VideoSlot[]> {
  // Keep the legacy setting separate. A write to one slot cannot overwrite another.
  const [main, extras] = await Promise.allSettled([
    videoSettings(fresh),
    extraVideos(fresh),
  ]);
  if (fresh && (main.status === "rejected" || extras.status === "rejected")) {
    throw new Error("Video library unavailable");
  }
  return [
    ...(main.status === "fulfilled"
      ? [{ slot: PRIMARY_SLOT, ...main.value }]
      : []),
    ...(extras.status === "fulfilled" ? extras.value : []),
  ];
}

export async function homepageVideos() {
  return (await videoLibrary()).filter((video) => video.enabled);
}

export async function saveVideo(item: FeaturedVideo, slot: string) {
  if (!validSlot(slot)) throw new Error("Invalid slot");
  const value = JSON.stringify(parseVideo(item));
  if (slot === PRIMARY_SLOT) await saveEntry(VIDEO_TAG, value);
  else await saveEntry(EXTRA_VIDEOS, value, slot);
}

export async function videoClicks() {
  const [clicks] = await fields([CLICKS]);
  const result = new Map<string, number>();
  for (const [key, count] of clicks) {
    const n = Number(count);
    if (Number.isSafeInteger(n) && n >= 0) result.set(key, n);
  }
  return result;
}

export async function countClick(id: string, slot: string) {
  const current = (await homepageVideos()).find((video) => video.slot === slot);
  if (current?.id === id) {
    await increment(CLICKS, clickField(slot, id));
  }
}
