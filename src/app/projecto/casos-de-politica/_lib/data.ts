import { createHash } from "node:crypto";
import casesJSON from "../data/casos.json";
import editionJSON from "../data/edicao.json";
import documentsJSON from "../data/documentos.json";
import partiesJSON from "../data/partidos.json";
import peopleJSON from "../data/pessoas.json";
import localImages from "../data/fotografias-locais.json";
import manifestJSON from "../data/manifesto.json";
import type { CaseRecord, Party, Person } from "./types";
import { tradicional as editCopy } from "@/projectos/ortografia/grafia";
import { applyEdition, buildIndex, summaryRows } from "./archive";

// Keep original source objects, identifiers and links in the imported archive.
function editCase(record: CaseRecord): CaseRecord {
  return {
    ...record,
    title: editCopy(record.title),
    dateKind: editCopy(record.dateKind),
    summary: editCopy(record.summary),
    detail: editCopy(record.detail),
    finality: editCopy(record.finality),
    affiliation: editCopy(record.affiliation),
    penalty: editCopy(record.penalty),
    people: record.people.map(p => ({...p, role: editCopy(p.role)})),
    timeline: record.timeline.map(t => ({...t, text: editCopy(t.text)})),
  };
}

// Import this module only in server pages and the download route.
export const cases = applyEdition(casesJSON as CaseRecord[], editionJSON.casos as CaseRecord[]).map(editCase);
export const documents = documentsJSON as CaseRecord[];
export const records = [...cases, ...documents];
export const parties = partiesJSON as Party[];
const cachedImages = new Set(localImages);
const editionPeople = applyEdition(peopleJSON as Person[], editionJSON.pessoas as Person[]);
export const people: Person[] = editionPeople.map((person) => {
  const source = person.portraitSource;
  if (!source?.imageUrl) return person;
  const key = createHash("sha256").update(source.imageUrl).digest("hex").slice(0, 24);
  if (!cachedImages.has(key)) return person;
  return {
    ...person,
    portraitSource: { ...source, localSrc: `/projectos/casos-de-politica/fotografias/${key}.webp` },
  };
});
export const manifest = manifestJSON;
export const index = buildIndex(records, parties);
export const rows = summaryRows(index, parties);
export const aliases: Record<string, string> = manifest.caseAliases;
export function recordById(id: string) {
  return records.find((r) => r.id === (aliases[id] || id));
}
export function personById(id: string) {
  return people.find((p) => p.id === id);
}
