import { z } from "zod";
import { pathPattern } from "./model";
import selection from "./arquivo.json";

export const labels = { covid:"Covid-19", tribunais:"Tribunais administrativos", cada:"CADA" };
export type Tag = keyof typeof labels;
export const tags = Object.keys(labels) as Tag[];
export const recordSchema = z.object({
  path:z.string().regex(pathPattern).max(600),
  title:z.string().trim().min(1).max(400),
  tags:z.array(z.enum(["covid","tribunais","cada"])).max(3),
});
export type Entry = z.infer<typeof recordSchema>;
export const seed = selection as Entry[];
export function combine(changes:Entry[]) {
  const map = new Map(seed.map(item=>[item.path,item]));
  changes.forEach(item=>map.set(item.path,item));
  return Array.from(map.values()).sort((a,b)=>b.path.localeCompare(a.path));
}
export function normalize(value:string){
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
}
export function matches(item:Entry,query:string) {
  const words=normalize(item.title+" "+item.path+" "+item.tags.map(t=>labels[t]).join(" "));
  return normalize(query).split(" ").every(word=>words.includes(word));
}
export function stamp(item:Entry){
  return item.path.slice(1,11).split("/").reverse().join(".");
}
