import { acquireLease, discard, entry, saveEntry } from "./edition-store";

export interface TTSMetadata {
  postId: number;
  blobUrl: string;
  generatedAt: string;
  contentHash: string;
  durationSeconds: number;
  chunkCount: number;
}

function getTTSKey(postId: number): string {
  return `tts:${postId}`;
}

// The audio bytes remain in Blob. Only the metadata and transient state live here.
export async function getTTSMetadata(postId: number): Promise<TTSMetadata | null> {
  const row = await entry(getTTSKey(postId));
  return row ? JSON.parse(row.value) as TTSMetadata : null;
}

export async function saveTTSMetadata(metadata: TTSMetadata): Promise<void> {
  await saveEntry(getTTSKey(metadata.postId), JSON.stringify(metadata));
}

export function acquireTTSBatchLock() {
  return acquireLease("tts:batch_running", 600);
}

export async function clearTTSBatchLock() {
  await discard("tts:batch_running");
}

export async function setTTSError(postId: number, message: string) {
  await saveEntry("tts:error:" + postId, message.slice(0, 200), "", 300);
}

export async function getTTSError(postId: number) {
  return (await entry("tts:error:" + postId))?.value ?? null;
}

export async function deleteTTSMetadata(postId: number) {
  await discard(getTTSKey(postId));
}
