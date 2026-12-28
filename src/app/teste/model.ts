export type Article = {
  id: string; title: string; image: string; url: string; section: string;
  date: string; author: string; lead: string
}
export type Edition = { desktop: string[]; mobile: string[] | null; model: number }
export const models = ["Clássica", "Investigação", "Dupla abertura"]
export function order(ids: string[], pool: string[]) {
  return Array.from(new Set([...ids.filter(id => pool.includes(id)), ...pool]))
}
export function place(ids: string[], id: string, index: number, swap: boolean) {
  const next = ids.slice()
  const from = next.indexOf(id)
  if (from < 0 || index < 0 || index >= ids.length) return next
  if (swap) [next[from], next[index]] = [next[index], next[from]]
  else {
    next.splice(from, 1)
    next.splice(index, 0, id)
  }
  return next
}
export function restore(raw: string, base: Edition): Edition {
  const e = JSON.parse(raw)
  if (!Array.isArray(e.desktop) || !(e.mobile === null || Array.isArray(e.mobile))
    || !Number.isInteger(e.model) || !models[e.model]) throw Error()
  return { desktop: order(e.desktop, base.desktop),
    mobile: e.mobile && order(e.mobile, base.desktop), model: e.model }
}
