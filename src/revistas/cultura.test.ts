import { culturaIssues, culturaReadPath } from "./cultura";
import { issuePeriod, issueForDisplay, parseMagazine } from "./model";
import { source } from "./analytics-core";
import { FIRST_ISSUE } from "./seed";

test("Cultura and weekly first editions validate only against their own local covers", () => {
  const first = culturaIssues[0];
  expect(parseMagazine(first, true).pdfUrl).toBe(first.pdfUrl);
  expect(parseMagazine(FIRST_ISSUE).coverUrl).toBe(FIRST_ISSUE.coverUrl);
  expect(() => parseMagazine(first)).toThrow();
  expect(() => parseMagazine(FIRST_ISSUE, true)).toThrow();
  expect(issuePeriod(first)).toBe("21 de Dezembro de 2026");
  expect(() =>
    parseMagazine({ ...first, pdfUrl: "https://example.org/a.pdf" }, true)
  ).toThrow();
});

test("Cultura uses distinct cover and opening routes for future issues", () => {
  const issue = {
    ...culturaIssues[0],
    number: 2,
    coverUrl: "data:image/jpeg;base64,AAAA",
  };
  expect(issueForDisplay(issue, true).coverUrl).toBe(
    "/cultura/revistas/capas/002"
  );
  expect(issueForDisplay(issue, false).coverUrl).toBe("/revistas/capas/002");
  const path = culturaReadPath(2, "homepage");
  expect(path).toBe("/cultura/revistas/002/ler?origem=homepage");
  const site = "https://paginaum.pt";
  for (const [page, origin] of [
    ["/cultura", "homepage"],
    ["/cultura/revistas", "arquivo"],
    ["/cultura/revistas/002", "edicao"],
  ]) {
    expect(
      source(new Request(site + path, { headers: { referer: site + page } }))
    ).toBe(origin);
  }
});
