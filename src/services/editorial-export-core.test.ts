import { allowedAsset, csvCell, lisbonDay, publicArticleUrl, safeName, utcPublication, validRange } from "./editorial-export-core";
import { buildZip, crc32 } from "./editorial-export-zip";

describe("Editorial export", () => {
  test("validates calendar dates and inclusive range of at most 31 days", () => {
    expect(validRange("2026-12-05", "2026-12-11")).toBe(true);
    expect(validRange("2026-12-01", "2026-12-31")).toBe(true);
    expect(validRange("2026-12-01", "2027-01-01")).toBe(false);
    expect(validRange("2026-02-30", "2026-03-01")).toBe(false);
    expect(validRange("2026-12-11", "2026-12-05")).toBe(false);
  });
  test("uses Lisbon days including summer time", () => {
    expect(lisbonDay(new Date("2026-07-01T23:30:00Z"))).toBe("2026-07-02");
    expect(lisbonDay(new Date("2026-12-11T23:30:00Z"))).toBe("2026-12-11");
    expect(utcPublication("2026-12-11T16:30:00")).toBe(Date.parse("2026-12-11T16:30:00Z"));
    expect(utcPublication(null)).toBeNull();
    expect(publicArticleUrl("2026-12-11T16:30:00", "um-artigo")).toBe("https://paginaum.pt/2026/12/11/um-artigo");
  });
  test("allows only publisher-controlled media paths", () => {
    const wp = "https://wordpress.example/";
    expect(allowedAsset("/media/2026/12/photo.jpg", wp)?.href).toBe("https://paginaum.pt/media/2026/12/photo.jpg");
    expect(allowedAsset("https://wordpress.example/wp-content/uploads/2026/photo.jpg", wp)).not.toBeNull();
    for (const bad of [
      "https://evil.example/a.jpg", "https://paginaum.pt/admin", "https://wordpress.example/wp-admin",
      "https://paginaum.pt/media/../../admin", "https://paginaum.pt/media/%2fadmin",
      "https://paginaum.pt.evil.example/media/a.jpg", "https://paginaum.pt@evil.example/media/a.jpg",
      "http://paginaum.pt/media/a.jpg", "https://paginaum.pt:8080/media/a.jpg",
      "https://127.0.0.1/a.jpg", "https://cdn.shopify.com/s/files/other/files/a.jpg",
    ]) expect(allowedAsset(bad, wp)).toBeNull();
  });
  test("CSV escapes formulas and embedded quotes; names cannot traverse paths", () => {
    expect(csvCell('A "quote"')).toBe('"A ""quote"""');
    expect(csvCell("=2+2")).toBe('"\'=2+2"');
    expect(safeName("../../segredo")).not.toContain("/");
  });
  test("creates a valid stored ZIP with UTF-8 filenames and CRC32", async () => {
    const bytes = new Uint8Array(new TextEncoder().encode("123456789"));
    expect(crc32(bytes)).toBe(0xcbf43926);
    const blob = buildZip([{ name: "artigos/edição.html", bytes }]);
    const v = new DataView(await blob.arrayBuffer());
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(v.getUint32(14, true)).toBe(0xcbf43926);
    expect(v.getUint32(v.byteLength - 22, true)).toBe(0x06054b50);
    expect(v.getUint16(v.byteLength - 12, true)).toBe(1);
    const central = v.getUint32(v.byteLength - 6, true);
    expect(v.getUint32(central, true)).toBe(0x02014b50);
    expect(() => buildZip([{ name: "../a", bytes }])).toThrow();
    expect(() => buildZip([{ name: "a", bytes }, { name: "a", bytes }])).toThrow();
  });
});
