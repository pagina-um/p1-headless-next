import "server-only";
import { anniversary, parseVideo, type FeaturedVideo } from "./model";

export const VIDEO_TAG = "p1-home-video-v1";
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

export async function homepageVideo() {
  try {
    const video = await videoSettings();
    return video.enabled ? video : null;
  } catch {
    // Don't restore a hidden campaign or fail the homepage during an outage.
    console.error("Could not load homepage video");
    return null;
  }
}

export async function saveVideo(item: FeaturedVideo) {
  const result = await redis("", [
    "SET",
    VIDEO_TAG,
    JSON.stringify(parseVideo(item)),
  ]);
  if (result !== "OK") throw new Error("Video not saved");
}

export async function videoClicks(id: string) {
  const raw = await redis("/hget/" + CLICKS + "/" + encodeURIComponent(id));
  const n = Number(raw ?? 0);
  if (!Number.isSafeInteger(n) || n < 0) throw new Error("Invalid counter");
  return n;
}

export async function countClick(id: string) {
  const current = await videoSettings();
  if (current.enabled && current.id === id) {
    await redis("", ["HINCRBY", CLICKS, current.id, "1"]);
  }
}
