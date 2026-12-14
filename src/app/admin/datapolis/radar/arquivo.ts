import type { Radar, Settings } from "./modelo";
export async function access<T>(
  initial: Settings,
  change: (r: Radar) => T | Promise<T>,
  write = false,
  url = process.env.KV_REST_API_URL,
  token = process.env.KV_REST_API_TOKEN
) {
  if (!url?.startsWith("https://") || !token) throw Error("config");
  const command = async (parts: string[]) => {
    const res = await fetch(url!, {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(parts),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw Error("storage");
    const obj = await res.json();
    if (obj.error || !("result" in obj)) throw Error("storage");
    return obj.result;
  };
  const key = "datapolis:radar:v1";
  const raw = await command(["GET", key]);
  if (raw !== null && typeof raw !== "string") throw Error("storage");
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
    if (
      next !== raw &&
      Number(
        await command([
          "EVAL",
          "if (redis.call('get',KEYS[1]) or '') ~= ARGV[1] then return 0 end redis.call('set',KEYS[1],ARGV[2]) return 1",
          "1",
          key,
          raw || "",
          next,
        ])
      ) !== 1
    )
      throw Error("conflict");
  }
  return result;
}
