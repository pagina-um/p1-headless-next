import { NextRequest } from "next/server";
import { webcrypto } from "node:crypto";
import { middleware, config } from "@/middleware";
import { GET } from "@/app/audiencias/dados/route";
import { getAudienciasReport } from "./audiencias";
import { AudienciasQueryError } from "./audiencias-query";
import type { AudienciasReport } from "@/types/audiencias";
import {
  AUDIENCIAS_SESSION_COOKIE,
  mintAudienciasSession,
} from "./audiencias-auth";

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
const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, "crypto");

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

function request(
  path: string,
  authorization?: string,
  additionalHeaders: Record<string, string> = {},
  method = "GET"
) {
  return new NextRequest(`https://paginaum.pt${path}`, {
    method,
    headers: {
      ...(authorization ? { authorization } : {}),
      ...additionalHeaders,
    },
  });
}

function expectPrivateHeaders(response: Response) {
  expect(response.headers.get("cache-control")).toContain("private");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("vary")).toContain("Authorization");
  expect(response.headers.get("vary")).toContain("Cookie");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
}

beforeAll(() => {
  Object.defineProperty(globalThis, "crypto", {
    configurable: true,
    value: webcrypto,
  });
});

afterAll(() => {
  if (originalCrypto)
    Object.defineProperty(globalThis, "crypto", originalCrypto);
  else Reflect.deleteProperty(globalThis, "crypto");
});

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
  ])(
    "protects page and data routes in %s/%s",
    async (nodeEnvironment, target) => {
      setEnvironment({
        NODE_ENV: nodeEnvironment,
        NEXT_PUBLIC_VERCEL_TARGET_ENV: target,
      });
      for (const path of ["/audiencias", "/audiencias/"]) {
        const response = await middleware(request(path));
        expect(response.status).toBe(307);
        expect(new URL(response.headers.get("location")!).pathname).toBe(
          "/audiencias/entrar"
        );
        expect(response.headers.get("www-authenticate")).toBeNull();
        expectPrivateHeaders(response);
      }
      const dataResponse = await middleware(request("/audiencias/dados"));
      expect(dataResponse.status).toBe(401);
      expect(dataResponse.headers.get("www-authenticate")).toBeNull();
      expectPrivateHeaders(dataResponse);
    }
  );

  it("fails closed when the private password is not configured", async () => {
    setEnvironment({ ADMIN_PASSWORD: undefined });
    const response = await middleware(request("/audiencias", authorised));
    expect(response.status).toBe(503);
    expectPrivateHeaders(response);
    expect(response.headers.get("x-middleware-next")).toBeNull();
  });

  it("does not accept legacy/public admin credentials for this private area", async () => {
    const legacy = `Basic ${Buffer.from("legacy-admin:legacy-password").toString("base64")}`;
    expect(
      (await middleware(request("/audiencias/dados", legacy))).status
    ).toBe(401);
  });

  it("continues authorised API clients without making responses cacheable", async () => {
    const response = await middleware(request("/audiencias/dados", authorised));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expectPrivateHeaders(response);
  });

  it("does not treat a different public path as the audience area", async () => {
    const response = await middleware(request("/audiencias-publicas"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each([
    ["/audiencias/entrar", "GET"],
    ["/audiencias/entrar", "HEAD"],
    ["/audiencias/entrar/autenticar", "POST"],
    ["/audiencias/sair", "POST"],
  ])(
    "allows only the documented authentication route %s %s",
    async (path, method) => {
      const response = await middleware(request(path, undefined, {}, method));
      expect(response.headers.get("x-middleware-next")).toBe("1");
      expectPrivateHeaders(response);
    }
  );

  it.each([
    ["/audiencias/entrar/dados", "GET"],
    ["/audiencias/entrar/autenticar/dados", "POST"],
    ["/audiencias/sair/dados", "POST"],
    ["/audiencias/entrar", "POST"],
    ["/audiencias/entrar/autenticar", "GET"],
    ["/audiencias/sair", "GET"],
  ])(
    "does not extend an authentication exemption to %s %s",
    async (path, method) => {
      const response = await middleware(request(path, undefined, {}, method));
      expect(response.headers.get("x-middleware-next")).toBeNull();
      expect([307, 401]).toContain(response.status);
      expectPrivateHeaders(response);
    }
  );

  it.each([
    "sec-fetch-site",
    "sec-fetch-mode",
    "sec-fetch-dest",
    "sec-fetch-user",
  ])(
    "does not reuse retained browser Basic credentials when %s is present",
    async (header) => {
      const browserHeaders = {
        [header]: header === "sec-fetch-user" ? "?1" : "same-origin",
      };
      const page = await middleware(
        request("/audiencias", authorised, browserHeaders)
      );
      const data = await middleware(
        request("/audiencias/dados", authorised, browserHeaders)
      );
      expect(page.status).toBe(307);
      expect(data.status).toBe(401);
    }
  );

  it("accepts a signed browser session for the protected data route", async () => {
    const session = await mintAudienciasSession();
    const response = await middleware(
      request("/audiencias/dados", undefined, {
        cookie: `${AUDIENCIAS_SESSION_COOKIE}=${session}`,
        "sec-fetch-site": "same-origin",
      })
    );
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expectPrivateHeaders(response);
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

  it("does not accept browser Basic credentials without a signed cookie", async () => {
    const response = await GET(
      request("/audiencias/dados", authorised, {
        "sec-fetch-site": "same-origin",
      })
    );
    expect(response.status).toBe(401);
    expect(reportMock).not.toHaveBeenCalled();
    expectPrivateHeaders(response);
  });

  it("rejects a forged browser cookie before calling the source", async () => {
    const response = await GET(
      request("/audiencias/dados", undefined, {
        cookie: `${AUDIENCIAS_SESSION_COOKIE}=forged.invalid`,
        "sec-fetch-site": "same-origin",
      })
    );
    expect(response.status).toBe(401);
    expect(reportMock).not.toHaveBeenCalled();
    expectPrivateHeaders(response);
  });

  it("accepts the signed browser cookie independently of middleware", async () => {
    const session = await mintAudienciasSession();
    const fixture = {
      ok: true,
      marker: "cookie-authorised-fixture",
    } as unknown as AudienciasReport;
    reportMock.mockResolvedValueOnce(fixture);
    const response = await GET(
      request("/audiencias/dados", undefined, {
        cookie: `${AUDIENCIAS_SESSION_COOKIE}=${session}`,
        "sec-fetch-site": "same-origin",
      })
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(fixture);
    expect(reportMock).toHaveBeenCalledTimes(1);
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

  it("preserves an asynchronous complete-hour query error as a private 400 response", async () => {
    const message = "Ainda não há uma hora completa para este período. Consulte um dia anterior ou aguarde a próxima hora.";
    reportMock.mockRejectedValueOnce(new AudienciasQueryError(message));
    const response = await GET(request("/audiencias/dados", authorised));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ ok: false, code: "INVALID_QUERY", message });
    expect(reportMock).toHaveBeenCalledTimes(1);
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
