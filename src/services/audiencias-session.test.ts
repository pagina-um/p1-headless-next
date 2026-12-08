import { createHmac, webcrypto } from "node:crypto";
import { NextRequest } from "next/server";
import {
  AUDIENCIAS_SESSION_COOKIE,
  AUDIENCIAS_SESSION_TTL_SECONDS,
  audienciasRequestAuthStatus,
  audienciasSessionConfigured,
  getAudienciasCookie,
  mintAudienciasSession,
  verifyAudienciasSession,
} from "./audiencias-auth";
import { POST as login } from "@/app/audiencias/entrar/autenticar/route";
import { POST as logout } from "@/app/audiencias/sair/route";

const username = "session-test-editor";
const password = "session-test-password:with-colon";
const secret = "session-test-random-secret-at-least-24-characters";
const origin = "https://paginaum.pt";
const now = Date.UTC(2026, 11, 8, 20, 0, 0);
const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, "crypto");
const basic = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`;

function setEnvironment(overrides: Record<string, string | undefined> = {}) {
  jest.replaceProperty(process, "env", {
    NODE_ENV: "test",
    ADMIN_USERNAME: username,
    ADMIN_PASSWORD: password,
    VERCEL_ANALYTICS_TOKEN: secret,
    ...overrides,
  });
}

function payloadOf(session: string): Record<string, unknown> {
  return JSON.parse(
    Buffer.from(session.split(".")[0], "base64url").toString("utf8")
  );
}

/** An independent Node HMAC signer exercises validation after a valid signature. */
function signedPayload(
  payload: Record<string, unknown>,
  signingPurpose = "paginaum:audiencias:session:v1"
) {
  const key = createHmac("sha256", secret)
    .update(
      JSON.stringify(["paginaum:audiencias:session-key:v1", username, password])
    )
    .digest();
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", key)
    .update(`${signingPurpose}.${encoded}`)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

function post(
  path: string,
  body: unknown = { username, password },
  requestOrigin: string | null = origin,
  extraHeaders: Record<string, string> = {}
) {
  return new NextRequest(`${origin}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(requestOrigin === null ? {} : { origin: requestOrigin }),
      ...extraHeaders,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function expectPrivate(response: Response) {
  expect(response.headers.get("cache-control")).toContain("private");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(response.headers.get("x-robots-tag")).toContain("noindex");
  expect(response.headers.get("www-authenticate")).toBeNull();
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

beforeEach(() => setEnvironment());
afterEach(() => jest.restoreAllMocks());

describe("Signed audience sessions", () => {
  it("creates a valid eight-hour session without public credential material", async () => {
    const session = await mintAudienciasSession(now);
    const payload = payloadOf(session);
    expect(await verifyAudienciasSession(session, now)).toBe(true);
    expect(Number(payload.exp) - Number(payload.iat)).toBe(8 * 60 * 60);
    expect(AUDIENCIAS_SESSION_TTL_SECONDS).toBe(8 * 60 * 60);
    const decoded = JSON.stringify(payload);
    for (const credential of [username, password, secret])
      expect(decoded).not.toContain(credential);
    expect(Object.keys(payload).sort()).toEqual([
      "exp",
      "iat",
      "nonce",
      "purpose",
      "v",
    ]);
  });

  it("expires at the signed expiry instant, not only when the browser discards the cookie", async () => {
    const session = await mintAudienciasSession(now);
    const lifetime = AUDIENCIAS_SESSION_TTL_SECONDS * 1000;
    expect(await verifyAudienciasSession(session, now + lifetime - 1)).toBe(
      true
    );
    expect(await verifyAudienciasSession(session, now + lifetime)).toBe(false);
  });

  it("rejects a modified signature and a modified expiry", async () => {
    const session = await mintAudienciasSession(now);
    const [encoded, signature] = session.split(".");
    const replacement = signature[0] === "A" ? "B" : "A";
    expect(
      await verifyAudienciasSession(
        `${encoded}.${replacement}${signature.slice(1)}`,
        now
      )
    ).toBe(false);
    const payload = payloadOf(session);
    const changed = Buffer.from(
      JSON.stringify({ ...payload, exp: Number(payload.exp) + 3600 })
    ).toString("base64url");
    expect(await verifyAudienciasSession(`${changed}.${signature}`, now)).toBe(
      false
    );
  });

  it("rejects another purpose even when the payload has a valid HMAC", async () => {
    const payload = payloadOf(await mintAudienciasSession(now));
    expect(await verifyAudienciasSession(signedPayload(payload), now)).toBe(true);
    expect(
      await verifyAudienciasSession(
        signedPayload({ ...payload, purpose: "different-application" }),
        now
      )
    ).toBe(false);
    expect(
      await verifyAudienciasSession(
        signedPayload(payload, "different-signing-namespace"),
        now
      )
    ).toBe(false);
  });

  it("rejects an excessive lifetime or future issue time even with a valid signature", async () => {
    const payload = payloadOf(await mintAudienciasSession(now));
    expect(
      await verifyAudienciasSession(
        signedPayload({ ...payload, exp: Number(payload.exp) + 1 }),
        now
      )
    ).toBe(false);
    expect(
      await verifyAudienciasSession(
        signedPayload({
          ...payload,
          iat: Number(payload.iat) + 31,
          exp: Number(payload.exp) + 31,
        }),
        now
      )
    ).toBe(false);
    expect(
      await verifyAudienciasSession(signedPayload({ ...payload, v: 2 }), now)
    ).toBe(false);
  });

  it.each([
    ["ADMIN_USERNAME", "changed-test-editor"],
    ["ADMIN_PASSWORD", "changed-test-password"],
    ["VERCEL_ANALYTICS_TOKEN", "changed-test-secret-at-least-24-characters"],
  ])(
    "invalidates an existing session after rotating %s",
    async (field, replacement) => {
      const session = await mintAudienciasSession(now);
      setEnvironment({ [field]: replacement });
      expect(await verifyAudienciasSession(session, now)).toBe(false);
    }
  );

  it.each([null, "", "forged.invalid", "a.b.c", "a".repeat(2049)])(
    "rejects malformed or oversized cookie %#",
    async (value) => {
      expect(await verifyAudienciasSession(value, now)).toBe(false);
    }
  );

  it("does not create sessions without the private signing configuration", async () => {
    setEnvironment({ VERCEL_ANALYTICS_TOKEN: undefined });
    expect(audienciasSessionConfigured()).toBe(false);
    await expect(mintAudienciasSession(now)).rejects.toThrow();
    expect(await verifyAudienciasSession("forged.invalid", now)).toBe(false);
  });

  it("reads only the exact cookie name", () => {
    expect(
      getAudienciasCookie(
        `other=one; ${AUDIENCIAS_SESSION_COOKIE}=expected; last=two`
      )
    ).toBe("expected");
    expect(
      getAudienciasCookie(`${AUDIENCIAS_SESSION_COOKIE}-other=wrong`)
    ).toBeNull();
    expect(
      getAudienciasCookie(`prefix-${AUDIENCIAS_SESSION_COOKIE}=wrong`)
    ).toBeNull();
  });
});

describe("Audience login and logout endpoints", () => {
  it("issues a secure scoped HttpOnly cookie and returns no credential", async () => {
    const response = await login(post("/audiencias/entrar/autenticar"));
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(JSON.parse(body)).toMatchObject({ ok: true });
    for (const credential of [username, password, secret])
      expect(body).not.toContain(credential);
    const cookie = response.headers.get("set-cookie")!;
    expect(cookie).toContain(`${AUDIENCIAS_SESSION_COOKIE}=`);
    expect(cookie).toMatch(/;\s*Path=\/audiencias(?:;|$)/i);
    expect(cookie).toMatch(/;\s*Max-Age=28800(?:;|$)/i);
    expect(cookie).toMatch(/;\s*HttpOnly(?:;|$)/i);
    expect(cookie).toMatch(/;\s*Secure(?:;|$)/i);
    expect(cookie).toMatch(/;\s*SameSite=Strict(?:;|$)/i);
    expect(cookie).not.toMatch(/;\s*Domain=/i);
    expect(
      await verifyAudienciasSession(getAudienciasCookie(cookie.split(";")[0]))
    ).toBe(true);
    expectPrivate(response);
  });

  it.each([
    null,
    "null",
    "https://other.example",
    "https://paginaum.pt.evil.example",
    "http://paginaum.pt",
  ])("rejects a missing or foreign login Origin %#", async (requestOrigin) => {
    const response = await login(
      post(
        "/audiencias/entrar/autenticar",
        { username, password },
        requestOrigin
      )
    );
    expect(response.status).toBe(403);
    expect(response.headers.get("set-cookie")).toBeNull();
    expectPrivate(response);
  });

  it("rejects incorrect credentials without issuing a cookie or exposing details", async () => {
    const response = await login(
      post("/audiencias/entrar/autenticar", {
        username,
        password: "incorrect-private-test-value",
      })
    );
    expect(response.status).toBe(401);
    expect(response.headers.get("set-cookie")).toBeNull();
    const body = await response.text();
    expect(body).not.toContain(username);
    expect(body).not.toContain("incorrect-private-test-value");
    expectPrivate(response);
  });

  it("fails closed if the private signing secret is missing", async () => {
    setEnvironment({ VERCEL_ANALYTICS_TOKEN: undefined });
    const response = await login(post("/audiencias/entrar/autenticar"));
    expect(response.status).toBe(503);
    expect(response.headers.get("set-cookie")).toBeNull();
    expectPrivate(response);
  });

  it("rejects malformed JSON", async () => {
    const response = await login(post("/audiencias/entrar/autenticar", "{"));
    expect(response.status).toBe(400);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rejects an oversized body independently of Content-Length", async () => {
    const response = await login(
      post("/audiencias/entrar/autenticar", {
        username,
        password: "x".repeat(5000),
      })
    );
    expect(response.status).toBe(413);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rejects an explicitly oversized Content-Length before processing the body", async () => {
    const response = await login(
      post("/audiencias/entrar/autenticar", { username, password }, origin, {
        "content-length": "5000",
      })
    );
    expect(response.status).toBe(413);
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("does not permit a foreign site to clear the session", async () => {
    const response = await logout(
      post("/audiencias/sair", {}, "https://other.example")
    );
    expect(response.status).toBe(403);
    expect(response.headers.get("set-cookie")).toBeNull();
    expectPrivate(response);
  });

  it("clears the same scoped cookie on logout and does not restore browser Basic authentication", async () => {
    const response = await logout(
      post("/audiencias/sair", {}, origin, {
        authorization: basic,
        "sec-fetch-site": "same-origin",
      })
    );
    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie")!;
    expect(cookie).toMatch(/;\s*Path=\/audiencias(?:;|$)/i);
    expect(cookie).toMatch(/;\s*Max-Age=0(?:;|$)/i);
    expect(cookie).toMatch(/;\s*HttpOnly(?:;|$)/i);
    expect(cookie).toMatch(/;\s*Secure(?:;|$)/i);
    expectPrivate(response);
    const browserHeaders = new Headers({
      authorization: basic,
      "sec-fetch-site": "same-origin",
    });
    expect(await audienciasRequestAuthStatus(browserHeaders)).toBe(
      "unauthorised"
    );
    expect(
      await audienciasRequestAuthStatus(new Headers({ authorization: basic }))
    ).toBe("authorised");
  });
});
