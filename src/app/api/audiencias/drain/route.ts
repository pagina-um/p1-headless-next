import { LIVE_BODY_LIMIT, ingestLiveEvents, liveConfigured, parseLiveBatch, validDrainSignature } from "@/services/audiencias-live";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const response = (status: number, ok = false) => Response.json({ ok }, { status, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } });

async function readBody(request: Request) {
  if (Number(request.headers.get("content-length")) > LIVE_BODY_LIMIT) throw new Error("too_large");
  const reader = request.body?.getReader();
  if (!reader) throw new Error("empty_body");
  const chunks: Uint8Array[] = [];
  let bytes = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => { timer = setTimeout(() => { void reader.cancel(); reject(new Error("body_timeout")); }, 5000); });
  try {
    while (true) {
      const part = await Promise.race([reader.read(), deadline]);
      if (part.done) break;
      bytes += part.value.byteLength;
      if (bytes > LIVE_BODY_LIMIT) { void reader.cancel(); throw new Error("too_large"); }
      chunks.push(part.value);
    }
    return Buffer.concat(chunks, bytes);
  } finally { clearTimeout(timer); reader.releaseLock(); }
}

export async function POST(request: Request) {
  if (!liveConfigured()) return response(503);
  const signature = request.headers.get("x-vercel-signature");
  if (!signature || !/^[a-fA-F0-9]{40}$/.test(signature)) return response(403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get("content-type") || "") || ![null, "identity"].includes(request.headers.get("content-encoding"))) return response(415);
  let raw: Buffer;
  try { raw = await readBody(request); } catch (error) { return response(error instanceof Error && error.message === "too_large" ? 413 : 400); }
  if (!validDrainSignature(raw, signature)) return response(403);
  let events;
  try { events = parseLiveBatch(JSON.parse(raw.toString("utf8"))); } catch { return response(400); }
  // The explicit Vercel delivery test proves signing/connectivity without adding sample traffic.
  if (request.headers.get("x-p1-audiencias-test") === "1") {
    console.info("AUDIENCIAS_DRAIN_TEST_OK");
    return response(200, true);
  }
  try {
    const inserted = await ingestLiveEvents(events);
    if (inserted) console.info("AUDIENCIAS_DRAIN_ACCEPTED", JSON.stringify({ accepted: events.length, inserted, receivedAt: new Date().toISOString(), lastEventAt: new Date(Math.max(...events.map(e => e.timestamp))).toISOString() }));
    return response(200, true);
  } catch {
    console.error("AUDIENCIAS_DRAIN_STORAGE_FAILED");
    return response(503);
  }
}
