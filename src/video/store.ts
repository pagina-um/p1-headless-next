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

async function redis(
  path: string,
  command?: string[],
  cached = false
): Promise<unknown> {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error("Video store not configured");
  const res = await fetch(url.replace(/\/+$/, "") + path, {
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(3500),
    ...(command ? { method: "POST", body: JSON.stringify(command) } : {}),
    ...(cached
      ? {
          cache: "force-cache" as const,
          next: { tags: [VIDEO_TAG], revalidate: 300 },
        }
      : { cache: "no-store" as const }),
  });
  if (!res.ok) throw new Error("Video store unavailable");
  const data = await res.json();
  if (data.error || !("result" in data)) throw new Error("Video store error");
  return data.result;
}

export async function videoSettings(fresh = false): Promise<FeaturedVideo> {
  const raw = await redis("/get/" + VIDEO_TAG, undefined, !fresh);
  if (raw === null) return anniversary;
  return parseVideo(typeof raw === "string" ? JSON.parse(raw) : raw);
}

function hashEntries(raw: unknown): [string, unknown][] {
  if (raw === null) return [];
  if (Array.isArray(raw)) {
    const pairs: [string, unknown][] = [];
    for (let i = 0; i < raw.length; i += 2)
      pairs.push([String(raw[i]), raw[i + 1]]);
    return pairs;
  }
  if (typeof raw === "object") return Object.entries(raw);
  throw new Error("Invalid hash");
}

async function extraVideos(fresh: boolean): Promise<VideoSlot[]> {
  const raw = await redis("/hgetall/" + EXTRA_VIDEOS, undefined, !fresh);
  const items: VideoSlot[] = [];
  for (const [slot, value] of hashEntries(raw)) {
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
  if (slot === PRIMARY_SLOT) {
    if ((await redis("", ["SET", VIDEO_TAG, value])) !== "OK")
      throw new Error("Video not saved");
  } else {
    const saved = await redis("", ["HSET", EXTRA_VIDEOS, slot, value]);
    if (saved !== 0 && saved !== 1) throw new Error("Video not saved");
  }
}

export async function videoClicks() {
  const fields = hashEntries(await redis("/hgetall/" + CLICKS));
  const result = new Map<string, number>();
  for (const [key, count] of fields) {
    const n = Number(count);
    if (Number.isSafeInteger(n) && n >= 0) result.set(key, n);
  }
  return result;
}

export async function countClick(id: string, slot: string) {
  const current = (await homepageVideos()).find((video) => video.slot === slot);
  if (current?.id === id) {
    await redis("", ["HINCRBY", CLICKS, clickField(slot, id), "1"]);
  }
}
