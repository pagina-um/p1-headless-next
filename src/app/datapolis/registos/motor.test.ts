import { numericRows } from "../perguntas/prioritarios";
import { recordEntry } from "./tipos";
import { advance, validateStep } from "./percurso";
import {
  portion,
  type Cell,
  type Column,
  type Plan,
} from "../perguntas/modelo";
import { combine, type Data } from "./motor";
import { archive, readContracts } from "./base";
import { POST } from "./route";
const book = { date: "2026-12-16", edition: "test" };
const party: Column = ["NIF do beneficiário", "text", ""];
const year: Column = ["Ano", "date", ""];
function data(rows: Cell[][], cs: Column[] = [party]): Data {
  return {
    rows,
    keys: cs.map((_, i) => i),
    info: {
      project: "test",
      id: "a",
      title: "A",
      source: "",
      href: "",
      note: "",
      part: 0,
      more: false,
      scope: "",
      read: rows.length,
      found: rows.length,
      matched: 0,
      unkeyed: 0,
      columns: cs,
    },
  };
}
test("composite joins count each pair once, skip empty, masked or malformed NIPCs and never substitute names", () => {
  const a = data(
    [
      ["506874249 | 500230757", "2024"],
      [null, "2024"],
      ["506874240", "2024"],
      ["50*****49", "2024"],
    ],
    [party, year]
  );
  const b = data(
    [
      ["500230757 | 506874249", "2024"],
      ["506874249", "2024"],
      ["506874249", "2023"],
      ["506874249", "2024-01"],
    ],
    [["NIPC", "text", ""], year]
  );
  const r = combine(a, b, 0, book);
  expect(r.total).toBe(2);
  expect(a.info.unkeyed).toBe(3);
  expect(b.info.matched).toBe(2);
});
test("no term equality over quantities and heterogeneous keys", () => {
  const price = data([[0]], [["Preço", "number", "EUR"]]);
  expect(() => combine(price, price, 0, book)).toThrow();
  expect(() =>
    combine(
      data([["Lisboa"]], [["Concelho", "text", ""]]),
      data([["Lisboa"]]),
      0,
      book
    )
  ).toThrow();
  const label = (): Data =>
    data(
      [[null], [""], ["Desconhecido"], ["São João"], ["Sao Joao"]],
      [["Nome", "text", ""]]
    );
  const d = combine(label(), label(), 0, book);
  expect(d.literal).toBe(true);
  expect(d.total).toBe(2);
});
test("joins paginate repeat keys without losing duplicates and reject changed evidence", () => {
  const list = () =>
    data(
      Array.from({ length: 12 }, () => ["2024"]),
      [year]
    );
  const first = combine(list(), list(), 0, book);
  expect(first.total).toBe(144);
  expect(first.rows).toHaveLength(20);
  expect(combine(list(), list(), 7, book, first.digest).rows).toHaveLength(4);
  expect(() =>
    combine(list(), data([["2023"]], [year]), 1, book, first.digest)
  ).toThrow();
});
test("the bounded reader never makes ordinary answers partial", () => {
  const p = { window: { index: 1, total: 0 } } as Plan;
  expect(portion(p, [1, 2, 3], 2)).toEqual([3]);
  expect(p.window?.total).toBe(2);
  expect(portion({} as Plan, [1, 2, 3], 2)).toEqual([1, 2, 3]);
  expect(() => portion(p, [1], 2)).toThrow();
});
test("BASE keeps zero prices and missing dates distinct and omits opaque party keys", () => {
  const row = {
    id: 99,
    pub: "2025-01-01",
    sig: "",
    title: "A",
    amt: 0,
    proc: "A",
    method: "A",
    mods: 0,
    geo: "",
    cpv: "",
    s: JSON.stringify([["uNotPublic", "Fornecedor"]]),
    b: JSON.stringify([["506874249", "Alcobaça"]]),
  };
  const { rows } = readContracts({
    rows: [row, { ...row, amt: null, id: 100 }],
    more: false,
  });
  expect(rows[0][2]).toBeNull();
  expect(rows[0][7]).toBeNull();
  expect(rows[0][8]).toBe(0);
  expect(rows[1][8]).toBeNull();
  expect(JSON.stringify(rows)).not.toContain("uNotPublic");
  expect(() => readContracts({ rows: [row, row], more: false })).toThrow();
});
test("origin and malformed input are rejected before source access", async () => {
  const send = (origin: string) =>
    POST(
      new Request("https://paginaum.pt/datapolis/registos", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ left: { id: "x", project: "y", part: -1 } }),
      })
    );
  expect((await send("https://example.org")).status).toBe(403);
  expect((await send("https://paginaum.pt")).status).toBe(400);
});
test("active BASE partitions bind every detail to its own record and reject stale editions", () => {
  const m = {
    version: "a".repeat(64),
    recordCount: 2,
    dataCutoff: "2026-12-16",
    validationPassed: true,
  };
  const block = {
    version: m.version,
    part: 0,
    parts: 2,
    total: 2,
    cut: m.dataCutoff,
    more: true,
    rows: [
      {
        id: 12,
        pub: m.dataCutoff,
        sig: "",
        title: "A",
        amt: 612000,
        proc: "A",
        method: "A",
        mods: 0,
        geo: "",
        cpv: "",
        s: "[]",
        b: "[]",
        d: [
          "tipo",
          "descrição",
          "",
          "",
          "",
          "",
          8800,
          null,
          "",
          "",
          [],
          [],
          "",
          "",
          "",
          "observação",
          [],
          "",
          "",
          "",
        ],
        history: [{ stamp: "2026-09-10" }],
      },
    ],
  };
  const { data, more } = archive(block, m, 0);
  expect(more).toBe(true);
  expect(data.rows[0]).toHaveLength(36);
  expect(data.columns).toHaveLength(36);
  expect(data.rows[0][21]).toBe(88);
  expect(data.rows[0][22]).toBeNull();
  expect(data.rows[0][30]).toBe("observação");
  expect(() => archive(block, { ...m, version: "b".repeat(64) }, 0)).toThrow();
  expect(() => archive({ ...block, more: false }, m, 0)).toThrow();
});
test("two by three public partitions run exactly once and stop on a changed source", () => {
  const seen = new Map<string, string>();
  let pos: { a: number; b: number } | null = { a: 0, b: 0 };
  const visited: string[] = [];
  while (pos) {
    const l = data([["2025"]], [year]),
      r = data([["2025"]], [year]);
    Object.assign(l.info, { parts: 2, part: pos.a, more: pos.a < 1 });
    Object.assign(r.info, { parts: 3, part: pos.b, more: pos.b < 2 });
    const result = combine(l, r, 0, book);
    validateStep(seen, pos, result, true);
    visited.push(pos.a + "/" + pos.b);
    expect(() =>
      validateStep(
        seen,
        pos!,
        { ...result, fingerprints: ["changed", "changed"] },
        true
      )
    ).toThrow();
    pos = advance(result);
  }
  expect(visited).toEqual(["0/0", "0/1", "0/2", "1/0", "1/1", "1/2"]);
});
test("missing periods are findable in records without entering ordinary numerical replies", () => {
  const input = [
    [2001, 3],
    [2002, null],
    [2003, 98, "n"],
    [2004, 0],
  ];
  expect(numericRows(input)).toEqual([
    ["2001", 3],
    ["2004", 0],
  ]);
  expect(numericRows(input, true)).toEqual([
    ["2001", 3],
    ["2002", null],
    ["2003", null],
    ["2004", 0],
  ]);
  const e = recordEntry({
    id: "ine-pop",
    project: "atlas-demografico",
    columns: [year, year, year, year, year],
    title: "População",
    kind: "table",
    live: "federado",
  });
  expect(e.columns).toHaveLength(17);
  expect(recordEntry(e)).toEqual(e);
});
