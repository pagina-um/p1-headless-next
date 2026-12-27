import { fields, saveEntry } from "@/services/edition-store";
import { unstable_cache } from "next/cache";
import "server-only";
import { culturaIssues } from "./cultura";
import { weeklyIssues } from "./seed";
import { REVISTAS_KEY, REVISTAS_TAG, parseMagazine, sortIssues, type Revista } from "./model";

export const catalogueKey = (cultura:boolean) => cultura ? "revistas:cultura:published:v1" : REVISTAS_KEY;
const bundledIssues = (cultura:boolean) => cultura ? culturaIssues : weeklyIssues;

async function stored(cultura: boolean) {
  const [rows] = await fields([catalogueKey(cultura)]);
  return rows.map(([field, value]) => {
    const row = parseMagazine(JSON.parse(value), cultura);
    if (String(row.number) !== field) throw Error("Invalid magazine catalogue");
    return row;
  });
}
const cached = unstable_cache(stored, ["p1-magazine-catalogue-sql"], {
  tags: [REVISTAS_TAG], revalidate: 300,
});

export async function listRevistas(fresh=false,cultura=false): Promise<Revista[]> {
  const bundled = bundledIssues(cultura);
  const issues = new Map<number, Revista>(bundled.map(row => [row.number, row]));
  try {
    const rows = fresh ? await stored(cultura) : await cached(cultura);
    for (const row of rows) issues.set(row.number, row);
    return sortIssues(Array.from(issues.values()));
  } catch(e) {
    if(fresh) throw e;
    // Do not make the entire news homepage unavailable during an outage.
    console.error("Magazine catalogue read failed");
    return sortIssues(bundled);
  }
}

export async function getRevista(number:number,cultura=false):Promise<Revista|undefined> {
  return (await listRevistas(false, cultura)).find(row => row.number === number);
}

export async function saveRevista(row: Revista, cultura=false) {
  const value = JSON.stringify(parseMagazine(row, cultura));
  await saveEntry(catalogueKey(cultura), value, String(row.number));
}
