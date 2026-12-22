jest.mock("server-only", () => ({}), { virtual: true });
jest.mock("@/services/config", () => ({
  ADMIN_CULTURA_USERNAME: "culture", ADMIN_CULTURA_PASSWORD: "test-culture",
  ADMIN_USERNAME: "editor", ADMIN_PASSWORD: "test-password", WP_URL: "https://wordpress.example/",
}));
jest.mock("@/historias/registry", () => ({ historiasMeta: () => [], historiaPath: () => "" }));
jest.mock("@/infografias/registry", () => ({ INFOGRAFIAS: {} }));

import { GET as cultureGET } from "@/app/admin-cultura/exportacao-editorial/dados/route";
import { GET } from "./route";

const base = "https://paginaum.pt/admin/exportacao-editorial/dados";
const auth = "Basic " + Buffer.from("editor:test-password").toString("base64");
function request(query: string, authorized = true) {
  return new Request(base + "?" + query, { headers: authorized ? { authorization: auth } : {} });
}
const mockFetch = jest.fn();
const originalFetch = global.fetch;

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "clearImmediate"] });
  jest.setSystemTime(new Date("2026-12-11T18:00:00Z"));
  mockFetch.mockReset();
  global.fetch = mockFetch;
});
afterEach(() => { jest.useRealTimers(); });
afterAll(() => { global.fetch = originalFetch; });

const post = { databaseId: 7, slug: "teste", date: "2026-12-11T10:00:00", dateGmt: "2026-12-11T10:00:00",
  status: "publish", hasPassword: false, isPreview: false, isRestricted: false, isRevision: false,
  title: "Teste", content: "<p>Texto integral.</p>" };
function graphql(data: unknown) { return Response.json({ data }); }

test("anonymous API requests are denied before any backend fetch", async () => {
  const response = await GET(request("kind=list", false));
  expect(response.status).toBe(401);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(mockFetch).not.toHaveBeenCalled();
});
test("list uses publication window, preserves cursor and filters restricted/future records", async () => {
  mockFetch.mockResolvedValueOnce(graphql({ posts: {
    nodes: [post, { ...post, databaseId: 8, isRestricted: true }, { ...post, databaseId: 9, dateGmt: "2026-12-11T23:00:00" }],
    pageInfo: { hasNextPage: true, endCursor: "next" },
  } }));
  const r = await GET(request("kind=list&from=2026-12-05&to=2026-12-11&cutoff=2026-12-11T12%3A00%3A00Z"));
  expect(r.status).toBe(200);
  const body = await r.json();
  expect(body.items.map((p: { databaseId: number }) => p.databaseId)).toEqual([7]);
  expect(body.next).toBe("next");
  const variables = JSON.parse(mockFetch.mock.calls[0][1].body).variables;
  expect(variables.range).toEqual({ after: { year: 2026, month: 12, day: 5 }, before: { year: 2026, month: 12, day: 11 }, inclusive: true });
});
test("rejects partial GraphQL responses and password-protected articles", async () => {
  mockFetch.mockResolvedValueOnce(Response.json({ data: { post }, errors: [{ message: "partial" }] }));
  expect((await GET(request("kind=article&id=7"))).status).toBe(502);
  mockFetch.mockResolvedValueOnce(graphql({ post: { ...post, hasPassword: true } }));
  expect((await GET(request("kind=article&id=7"))).status).toBe(404);
  mockFetch.mockResolvedValueOnce(graphql({ post }));
  const r = await GET(request("kind=article&id=7"));
  expect((await r.json()).article.content).toBe(post.content);
});
test("denies arbitrary media origins before network access", async () => {
  const r = await GET(request("kind=asset&url=" + encodeURIComponent("https://evil.example/image.jpg")));
  expect(r.status).toBe(400);
  expect(mockFetch).not.toHaveBeenCalled();
});

test("Cultura exports the same public content with independent access", async () => {
  const url = "https://paginaum.pt/admin-cultura/exportacao-editorial/dados?kind=article&id=7";
  const culture = new Request(url, {headers: {authorization: "Basic " + Buffer.from("culture:test-culture").toString("base64")}});
  expect((await cultureGET(new Request(url))).status).toBe(401);
  expect((await cultureGET(new Request(url,{headers:{authorization:auth}}))).status).toBe(401);
  expect((await GET(culture)).status).toBe(401);
  expect(mockFetch).not.toHaveBeenCalled();
  mockFetch.mockResolvedValueOnce(graphql({post}));
  const r = await cultureGET(culture);
  expect(r.status).toBe(200);
  expect((await r.json()).article.content).toBe(post.content);
  mockFetch.mockResolvedValueOnce(graphql({post:{...post,isRestricted:true}}));
  expect((await cultureGET(culture)).status).toBe(404);
});
