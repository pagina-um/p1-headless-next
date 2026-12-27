import type { Radar, Settings } from "./modelo";
export async function access<T>(
  initial: Settings,
  change: (r: Radar) => T | Promise<T>,
  write = false,
  connection?: ReturnType<typeof import("@/services/edition-driver").records>,
) {
  const { entry, compareValues } = connection ?? await import("@/services/edition-store");
  const key = "datapolis:radar:v1";
  const raw = (await entry(key))?.value ?? null;
  const state: Radar = raw
    ? JSON.parse(raw)
    : { version: 0, settings: initial, seen: [], items: [] };
  // Enable the complete catalogue once, then honour subsequent opt-outs.
  for (const [slug, rule] of Object.entries(initial.rules)) {
    const saved = (state.settings.rules[slug] ??= { ...rule });
    if (!state.selectionMode) {
      saved.alert = true;
      saved.draft = true;
    }
  }
  state.selectionMode = true;
  const result = await change(state);
  if (write) {
    const next = JSON.stringify(state);
    if (next !== raw) {
      const [saved] = await compareValues([{ key, expected: raw, value: next }]);
      if (!saved) throw Error("conflict");
    }
  }
  return result;
}
