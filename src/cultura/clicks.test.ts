import { POST } from "@/app/cultura/clique/route";
import { readCulturaClicks } from "./clicks";

jest.mock("server-only", () => ({}), { virtual: true });
const mockIncr = jest.fn();
const mockGet = jest.fn();
jest.mock("@/services/edition-store", () => ({
  increment: (k: string) => mockIncr(k), entry: (k: string) => mockGet(k),
}));

const origin = "https://paginaum.pt";
const original = process.env;
beforeEach(() => {
  jest.clearAllMocks();
  process.env = {
    ...original,
    VERCEL_ENV: "production",
  };
});
afterEach(() => {
  process.env = original;
});

function click(extra: Record<string, string> = {}, site = origin) {
  return POST(
    new Request(site + "/cultura/clique", {
      method: "POST",
      headers: {
        "user-agent": "Mozilla/5.0",
        "sec-fetch-site": "same-origin",
        referer: site + "/",
        origin: site,
        ...extra,
      },
    })
  );
}

it("stores only an aggregate and never exposes the tally to visitors", async () => {
  mockGet.mockResolvedValueOnce(null).mockResolvedValueOnce({ value: "2" });
  expect(await readCulturaClicks()).toBe(0);
  const response = await click();
  await click({}, "https://www.paginaum.pt");
  expect(response.status).toBe(204);
  expect(await response.text()).toBe("");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(mockIncr).toHaveBeenCalledTimes(2);
  expect(await readCulturaClicks()).toBe(2);
  expect(mockIncr.mock.calls[0]).toEqual(mockGet.mock.calls[0]);
  expect(mockIncr.mock.calls[1]).toEqual(mockGet.mock.calls[1]);
});

it("excludes other pages, previews, prefetches, bots and external origins", async () => {
  const excluded: Record<string, string>[] = [
    { referer: origin + "/admin/preview" },
    { referer: origin + "/cultura" },
    { "sec-purpose": "prefetch" },
    { "user-agent": "Googlebot/2.1" },
    { "sec-fetch-site": "cross-site" },
    { origin: "https://example.org" },
    { authorization: "Basic test" },
  ];
  for (const extra of excluded) await click(extra);
  await click({}, "https://example.org");
  process.env.VERCEL_ENV = "preview";
  await click();
  expect(mockIncr).not.toHaveBeenCalled();
});

it("distinguishes an unavailable counter from a genuine zero", async () => {
  mockGet.mockRejectedValueOnce(new Error("offline"));
  await expect(readCulturaClicks()).rejects.toThrow("offline");
  mockGet.mockResolvedValueOnce({ value: "-1" });
  await expect(readCulturaClicks()).rejects.toThrow("Invalid Cultura counter");
});
