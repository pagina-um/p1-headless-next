import { NextRequest } from "next/server";
import { middleware, config } from "@/middleware";
import { GET } from "@/app/audiencias/dados/route";
import { getAudienciasReport } from "./audiencias";
import type { AudienciasReport } from "@/types/audiencias";

jest.mock("./config", () => ({
  ADMIN_USERNAME: "legacy-admin",
  ADMIN_PASSWORD: "legacy-password",
  ADMIN_CULTURA_USERNAME: "legacy-cultura",
  ADMIN_CULTURA_PASSWORD: "legacy-cultura-password",
}));

jest.mock("./audiencias", () => ({
  getAudienciasReport: jest.fn(),
  AudienciasSourceError: class extends Error {},
}));

const username = "audience-test-editor";
const password = "audience-test-password";
const token = "audience-test-token-never-render";
const authorised = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;
const reportMock = jest.mocked(getAudienciasReport);

function setEnvironment(overrides: Record<string, string | undefined> = {}) {
  // Replace only this test process's environment. Never inspect real credentials.
  jest.replaceProperty(process, "env", {
    NODE_ENV: "test",
    NEXT_PUBLIC_VERCEL_TARGET_ENV: "preview",
    ADMIN_USERNAME: username,
    ADMIN_PASSWORD: password,
    VERCEL_ANALYTICS_TOKEN: token,
    ...overrides,
  });
}

function request(path: string, authorization?: string) {
  return new NextRequest(`https://paginaum.pt${path}`, {
    headers: authorization ? { authorization } : {},
  });
}

function expectPrivateHeaders(response: Response) {
  expect(response.headers.get("cache-control")).toContain("private");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("vary")).toContain("Authorization");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
}

beforeEach(() => {
  jest.clearAllMocks();
  setEnvironment();
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Audience middleware boundary", () => {
  it("includes the page and all descendants in the Next.js matcher", () => {
    expect(config.matcher).toContain("/audiencias/:path*");
  });

  it.each([
    ["development", "development"],
    ["production", "preview"],
    ["production", "production"],
  ])("protects page and data routes in %s/%s", (nodeEnvironment, target) => {
    setEnvironment({
      NODE_ENV: nodeEnvironment,
      NEXT_PUBLIC_VERCEL_TARGET_ENV: target,
    });
    for (const path of ["/audiencias", "/audiencias/", "/audiencias/dados"]) {
      const response = middleware(request(path));
      expect(response.status).toBe(401);
      expect(response.headers.get("www-authenticate")).toContain("Basic");
      expectPrivateHeaders(response);
    }
  });

  it("fails closed when the private password is not configured", () => {
    setEnvironment({ ADMIN_PASSWORD: undefined });
    const response = middleware(request("/audiencias", authorised));
    expect(response.status).toBe(503);
    expectPrivateHeaders(response);
    expect(response.headers.get("x-middleware-next")).toBeNull();
  });

  it("does not accept legacy/public admin credentials for this private area", () => {
    const legacy = `Basic ${Buffer.from("legacy-admin:legacy-password").toString("base64")}`;
    expect(middleware(request("/audiencias/dados", legacy)).status).toBe(401);
  });

  it("continues authorised requests without making responses cacheable", () => {
    const response = middleware(request("/audiencias/dados", authorised));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expectPrivateHeaders(response);
  });

  it("does not treat a different public path as the audience area", () => {
    const response = middleware(request("/audiencias-publicas"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("Audience data route independently verifies authentication", () => {
  it("rejects an unauthenticated request before parsing filters or querying Vercel", async () => {
    const response = await GET(request("/audiencias/dados?from=invalid"));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "UNAUTHORISED",
    });
    expect(reportMock).not.toHaveBeenCalled();
    expectPrivateHeaders(response);
  });

  it("fails closed without credentials even if middleware were bypassed", async () => {
    setEnvironment({ ADMIN_USERNAME: undefined, ADMIN_PASSWORD: undefined });
    const response = await GET(request("/audiencias/dados", authorised));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "NOT_CONFIGURED",
    });
    expect(reportMock).not.toHaveBeenCalled();
    expectPrivateHeaders(response);
  });

  it("rejects a wrong password without calling the source", async () => {
    const incorrect = `Basic ${Buffer.from(`${username}:incorrect`).toString("base64")}`;
    const response = await GET(request("/audiencias/dados", incorrect));
    expect(response.status).toBe(401);
    expect(reportMock).not.toHaveBeenCalled();
    expectPrivateHeaders(response);
  });

  it("rejects an invalid authenticated query without calling the source", async () => {
    const response = await GET(
      request("/audiencias/dados?from=invalid", authorised)
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      ok: false,
      code: "INVALID_QUERY",
    });
    expect(reportMock).not.toHaveBeenCalled();
    expectPrivateHeaders(response);
  });

  it("returns only the service result to an authorised request", async () => {
    const fixture = {
      ok: true,
      marker: "private-report-fixture",
    } as unknown as AudienciasReport;
    reportMock.mockResolvedValueOnce(fixture);
    const response = await GET(request("/audiencias/dados", authorised));
    expect(response.status).toBe(200);
    expect(reportMock).toHaveBeenCalledTimes(1);
    const body = await response.text();
    expect(JSON.parse(body)).toEqual(fixture);
    for (const secret of [username, password, token])
      expect(body).not.toContain(secret);
    expectPrivateHeaders(response);
  });
});
