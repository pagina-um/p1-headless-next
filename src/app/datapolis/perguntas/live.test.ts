import { completeDailyPeriod, dailyMortalityPlan, decodeMortality, decodePublicRows, withLiveEntries } from "./live";
import { fold, type Catalogue } from "./modelo";

const catalogue: Catalogue = { edition: "test", date: "2026-12-15", projects: [
  {slug: "atlas-da-mortalidade", title: "Atlas da Mortalidade", href: "/atlas"},
], entries: [
  {project: "atlas-da-mortalidade", id: "old-daily", title: "Óbitos diários em Portugal", kind: "series", unit: "óbitos", first: "2025-11-01"},
]};
const dates = Array.from({length: 365}, (_, i) => new Date(Date.UTC(2021, 0, i+1)).toISOString().slice(0, 10));
const payload = (ds: string[], values: (number|null)[]) => ({daily: {dates: ds, series: [{id:"pt",values}]}});
test("routes both reported questions to the full national daily dataset", () => {
  const c = withLiveEntries(catalogue);
  for (const q of ["Qual foi o dia com mais mortes em 2021?", "Qual foi o dia com mais mortes em 2021 em Portugal por todas as idades?"]) {
    expect(dailyMortalityPlan(c,fold(q),"2021","2021")).toMatchObject({project:"atlas-da-mortalidade",id:"old-daily",op:"maximo",from:"2021",to:"2021",filters:[]});
  }
  expect(c.entries[0].first).toBeUndefined();
});
test("does not interpret restricted populations as the national total", () => {
  const c = withLiveEntries(catalogue);
  for (const q of ["Qual foi o dia com mais mortes em Lisboa em 2021?", "Qual foi o dia com mais mortes por covid em 2021?", "Qual foi o dia com mais mortes de pessoas com 80 anos em 2021?"]) {
    expect(dailyMortalityPlan(c,fold(q),"2021","2021")).toBeUndefined();
  }
});
test("reads every daily record, including historical records outside the radar window", () => {
  const historical = ["2020-12-31", ...dates];
  const recent = Array.from({length: 400}, (_, i) => new Date(Date.UTC(2022,0,i+1)).toISOString().slice(0,10));
  const all = [...historical,...recent];
  const values = all.map(d => d === "2021-01-15" ? 987 : 100);
  const rows = decodeMortality(payload(all, values)).filter(([d]) => d.startsWith("2021"));
  expect(completeDailyPeriod(rows,"2021","2021")).toBe(true);
  expect(rows.reduce((a,b) => a[1] > b[1] ? a : b)).toEqual(["2021-01-15",987]);
});
test("rejects incomplete years, invalid dates, duplicates, and mismatched columns", () => {
  const rows = decodeMortality(payload(dates, dates.map((_,i) => i===20 ? null : 100)));
  expect(completeDailyPeriod(rows,"2021","2021")).toBe(false);
  expect(completeDailyPeriod(rows.slice(30),"2021","2021")).toBe(false);
  expect(() => decodeMortality(payload(["2021-02-29"],[100]))).toThrow();
  expect(() => decodeMortality(payload(["2021-01-01","2021-01-01"],[100,200]))).toThrow();
  expect(() => decodeMortality(payload(dates,[100]))).toThrow();
});
test("keeps all public property records and missing amounts", () => {
  expect(decodePublicRows("patrimonio",{records:[{year:2021,recipient:"A",donor:"B",purpose:"C",cents:10000},{year:2022,recipient:"D",cents:null}]})).toEqual([["A","2021","B","C",100],["D","2022",null,null,null]]);
});


import { parseManifest } from "./federados";

const manifestFixture = {
  version: 1,
  datasets: [{
    id: "observacoes", title: "Observações publicadas", note: "Dados de teste",
    columns: [["Ano", "date", ""], ["Valor", "number", "€"]],
    operations: ["somar"], additive: [1],
    partitions: [{path:"/dados/datapolis/2021.json",from:"2021",to:"2021"}],
  }],
};
test("accepts a versioned public dataset with explicit schema and allowed operations", () => {
  const [a] = parseManifest("atlas-da-mortalidade", manifestFixture);
  expect(a.entry).toMatchObject({id:"publico-observacoes",live:"federado",allowed:["somar"],additive:[1]});
});
test("rejects foreign paths, traversal, unknown operations, and nonnumeric sums", () => {
  const d=manifestFixture.datasets[0];
  for (const path of ["https://example.com/data.json","/dados/datapolis/../private.json","/api/admin.json"]) {
    expect(()=>parseManifest("atlas-da-mortalidade",{version:1,datasets:[{...d,partitions:[{path}]}]})).toThrow();
  }
  expect(()=>parseManifest("atlas-da-mortalidade",{version:1,datasets:[{...d,operations:["delete"]}]})).toThrow();
  expect(()=>parseManifest("atlas-da-mortalidade",{version:1,datasets:[{...d,additive:[0]}]})).toThrow();
});
