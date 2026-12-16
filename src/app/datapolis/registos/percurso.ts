import type { Result } from "./tipos";
export type Position = { a: number; b: number };
export function advance(r: Pick<Result, "sources">): Position | null {
  const [l, h] = r.sources;
  if (h?.more) return { a: l.part, b: h.part + 1 };
  return l.more ? { a: l.part + 1, b: 0 } : null;
}
// Pin repeated partitions during a traversal. This prevents a corrected
// source from silently changing the meaning of pairs already displayed.
export function validateStep(
  seen: Map<string, string>,
  pos: Position,
  r: Result,
  dual: boolean
) {
  if (
    r.sources.length !== (dual ? 2 : 1) ||
    r.sources[0].part !== pos.a ||
    (dual && r.sources[1].part !== pos.b)
  )
    throw Error("A posição devolvida não corresponde à parte pedida.");
  const entries: [string, string][] = [];
  for (let i = 0; i < r.sources.length; i++) {
    const s = r.sources[i],
      rev = r.fingerprints[i];
    if (!rev) throw Error("Falta a assinatura da parte consultada.");
    const family = JSON.stringify([
      r.edition,
      s.id,
      s.columns,
      s.parts,
      s.source.match(/[?&]version=([a-f0-9]{64})/)?.[1],
    ]);
    entries.push([String(i), family], [i + "/" + s.part, rev]);
  }
  for (const [k, v] of entries)
    if (seen.has(k) && seen.get(k) !== v)
      throw Error(
        "A edição ou os resultados de uma parte mudaram. Recomece o percurso."
      );
  for (const [k, v] of entries) seen.set(k, v);
}
