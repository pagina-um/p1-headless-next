import { z } from "zod";

export const pathPattern = /^\/\d{4}\/\d{2}\/\d{2}\/[a-zA-Z0-9_%-]+$/
export const copySchema = z.object({
  kicker: z.string().max(120),
  title: z.string().trim().min(1).max(400),
  intro: z.string().max(900),
});
export const cardSchema = copySchema.extend({
  path: z.string().max(600).regex(pathPattern),
  image: z.string().max(2048).regex(/^(?:$|https:\/\/[^\s]+|\/[\w-]+\/[^\s]+)$/),
  topic: z.string().max(80),
});
export type Card = z.infer<typeof cardSchema>;
export const edition = z.array(cardSchema).max(80).refine(
  cards => new Set(cards.map(c => c.path)).size === cards.length
);
export type Issue = { date: string; cards: Card[] };
export type Desk = { archive?: import("./archive").Entry[]; version: string; draft: Card[]; live: Issue | null; history: Issue[] };
export function move(cards: Card[], from: number, to: number) {
  const next = cards.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
export function width(index: number, count: number) {
  if (index === 0) return count === 1 ? "md:col-span-6" : "md:col-span-4";
  if (index === 1) return "md:col-span-2";
  const remaining = count - index;
  if (remaining === 1 && count === 3) return "md:col-span-6";
  const tail = (count - 2) % 3;
  return (tail === 1 && remaining <= 4) || (tail === 2 && remaining <= 2)
    ? "md:col-span-3" : "md:col-span-2";
}
