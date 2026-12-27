import { compareValues, entry } from "@/services/edition-store";
import type { Desk, Card } from "./model";

const key = "memoria:desk:v1";
export async function readDesk(): Promise<Desk> {
  const row = await entry(key);
  return row ? JSON.parse(row.value) as Desk : { version: "", draft: [], live: null, history: [] };
}
export async function save(version: string, cards: Card[], publish: boolean, archive?: Desk["archive"]) {
  const row = await entry(key);
  const old: Desk = row ? JSON.parse(row.value) : { version: "", draft: [], live: null, history: [] };
  if (old.version !== version) return null;
  const next: Desk = {
    version: crypto.randomUUID(), draft: archive ? old.draft : cards, archive: archive ?? old.archive,
    live: publish ? { date: new Date().toISOString(), cards } : old.live,
    history: publish && old.live ? [old.live, ...old.history].slice(0, 8) : old.history,
  };
  const [ok] = await compareValues([{ key, expected: row?.value ?? null, value: JSON.stringify(next) }]);
  return ok ? next : null;
}
