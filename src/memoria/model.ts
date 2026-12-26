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
