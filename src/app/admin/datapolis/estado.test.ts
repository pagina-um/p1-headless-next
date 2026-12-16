import { catalog } from "./catalogo";
import {
  Store,
  expire,
  enqueue,
  claim,
  finish,
  current,
  inspect,
  type Receipt,
} from "./estado";
import { PROJECTOS } from "@/projectos/registry";
import { POST, GET } from "./operacoes/route";
jest.mock("@/services/config", () => ({
  ADMIN_USERNAME: "test",
  ADMIN_PASSWORD: "private",
}));
const stamp = new Date().toISOString();
const check = { at: stamp, hash: "2".repeat(64) };
const first = claim({ history: [] }, true);
const receipt: Receipt = {
  ...first.job!,
  at: stamp,
  outcome: "published",
  edition: "v1",
  sourceDate: "2026-12",
  digest: "1".repeat(64),
  proof: check.hash,
  records: 10,
  added: 1,
};
const ok = finish(first, receipt, check);
test("The registry covers every original, excluding CORPUS", () => {
  expect(PROJECTOS.some((p) => p.slug === "corpus")).toBe(true);
  expect(Object.keys(catalog).sort()).toEqual(
    PROJECTOS.map((p) => p.slug)
      .filter((s) => s !== "corpus")
      .sort()
  );
  const db = new Store(catalog, "https://example.org", "test");
  for (const bad of ["corpus", "constructor", "../news"])
    expect(() => db.key(bad)).toThrow();
});
test("Queues only one job and rejects overlapping execution", () => {
  const pending = enqueue(ok);
  expect(() => enqueue(pending)).toThrow();
  expect(() => claim(ok, false)).toThrow();
  expect(() => claim(claim(pending, false), true)).toThrow();
  expect(() => finish(first, { ...receipt, id: "other" }, check)).toThrow();
  expect(
    expire(first, new Date(Date.now() + 4 * 3600000).toISOString()).history[0]
      .reason
  ).toBe("expired");
});
test("Requires a matching served receipt, source date and count", () => {
  expect(current(ok)).toBe(true);
  expect(current({ ...ok, check: { at: stamp, error: "HTTP 429" } })).toBe(
    false
  );
  expect(current(ok, "2000-01-01T00:00:00Z")).toBe(false);
  for (const invalid of [
    { proof: "bad" },
    { records: 0 },
    { sourceDate: undefined },
    { digest: "bad" },
    { added: -1 },
    { outcome: "unchanged" as const },
  ])
    expect(() => finish(first, { ...receipt, ...invalid }, check)).toThrow();
  expect(
    current(finish(first, { ...receipt, outcome: "partial", reason: "source" }))
  ).toBe(false);
});
test("Only a previously verified distinct edition can be restored", () => {
  expect(() => enqueue(ok, receipt.id)).toThrow();
  const second = claim(ok, true);
  const next = finish(
    second,
    { ...receipt, id: second.job!.id, digest: "3".repeat(64) },
    check
  );
  const rollback = claim(enqueue(next, receipt.id), false);
  const restored = {
    ...receipt,
    id: rollback.job!.id,
    outcome: "restored" as const,
  };
  expect(() => finish(rollback, { ...restored, records: 9 }, check)).toThrow();
  expect(finish(rollback, restored, check).history).toHaveLength(3);
});
test("Blocks unauthenticated, foreign-origin and invalid project requests", async () => {
  const url = "https://paginaum.pt/admin/datapolis/operacoes";
  expect((await GET(new Request(url))).status).toBe(401);
  const post = (origin: string) =>
    POST(
      new Request(url, {
        method: "POST",
        headers: {
          authorization:
            "Basic " + Buffer.from("test:private").toString("base64"),
          "content-type": "application/json",
          "x-datapolis": "admin",
          origin,
        },
        body: JSON.stringify({ slug: "corpus", action: "update" }),
      })
    );
  expect((await post("https://example.org")).status).toBe(403);
  expect((await post("https://paginaum.pt")).status).toBe(400);
});
test("Rejects a 200 maintenance page", async () => {
  const mock = jest
    .spyOn(global, "fetch")
    .mockResolvedValue(new Response("<html>Maintenance</html>"));
  try {
    expect((await inspect("https://example.org/a.json")).hash).toBeUndefined();
  } finally {
    mock.mockRestore();
  }
});
