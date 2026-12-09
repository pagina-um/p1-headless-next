import { accessEnabled, accessConfigured, accessIdentity } from "./audiencias-access-store";
/** Shared by the Edge middleware and server route. Never import from client code. */
export const AUDIENCIAS_PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Vary": "Authorization, Cookie",
};

export const AUDIENCIAS_SESSION_COOKIE = "__Secure-p1_audiencias";
export const AUDIENCIAS_SESSION_TTL_SECONDS = 8 * 60 * 60;
const SESSION_PURPOSE = "paginaum:audiencias:session:v1";

export type AudienciasAuthStatus = "authorised" | "unauthorised" | "unconfigured";

function equal(left: string, right: string): boolean {
  let different = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    different |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  }
  return different === 0;
}

export function audienciasAuthStatus(
  header: string | null,
  username = process.env.ADMIN_USERNAME,
  password = process.env.ADMIN_PASSWORD
): AudienciasAuthStatus {
  if (!username || !password) return "unconfigured";
  if (!header || header.length > 4096) return "unauthorised";
  const match = /^Basic\s+([A-Za-z0-9+/]+={0,2})$/i.exec(header);
  if (!match) return "unauthorised";
  try {
    const bytes = Uint8Array.from(atob(match[1]), (character) => character.charCodeAt(0));
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const colon = decoded.indexOf(":");
    if (colon < 0) return "unauthorised";
    const userMatches = equal(decoded.slice(0, colon), username);
    const passwordMatches = equal(decoded.slice(colon + 1), password);
    return userMatches && passwordMatches ? "authorised" : "unauthorised";
  } catch {
    return "unauthorised";
  }
}

export function isAudienciasPath(pathname: string): boolean {
  return pathname === "/audiencias" || pathname.startsWith("/audiencias/");
}

export function audienciasSessionConfigured(): boolean {
  return !!process.env.ADMIN_USERNAME && !!process.env.ADMIN_PASSWORD &&
    (process.env.VERCEL_ANALYTICS_TOKEN?.length ?? 0) >= 24;
}

function encodeBytes(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index++) binary += String.fromCharCode(bytes[index]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBytes(value: string): Uint8Array<ArrayBuffer> {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid private session encoding");
  const normal = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normal.padEnd(Math.ceil(normal.length / 4) * 4, "="));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function sessionKey(): Promise<CryptoKey> {
  if (!audienciasSessionConfigured()) throw new Error("Private session configuration is unavailable");
  const encoder = new TextEncoder();
  const master = await crypto.subtle.importKey("raw", encoder.encode(process.env.VERCEL_ANALYTICS_TOKEN), {
    name: "HMAC", hash: "SHA-256",
  }, false, ["sign"]);
  // Namespace and private credential binding isolate this key and invalidate sessions after rotation.
  // Neither credential nor its hash is placed in the public session payload.
  const binding = encoder.encode(JSON.stringify([
    "paginaum:audiencias:session-key:v1", process.env.ADMIN_USERNAME, process.env.ADMIN_PASSWORD,
  ]));
  const derived = await crypto.subtle.sign("HMAC", master, binding);
  return crypto.subtle.importKey("raw", derived, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function mintAudienciasSession(now = Date.now()): Promise<string> {
  const key = await sessionKey();
  const issuedAt = Math.floor(now / 1000);
  const payload = {
    v: 1, purpose: SESSION_PURPOSE, iat: issuedAt,
    exp: issuedAt + AUDIENCIAS_SESSION_TTL_SECONDS,
    nonce: encodeBytes(crypto.getRandomValues(new Uint8Array(16))),
  };
  const encoded = encodeBytes(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${SESSION_PURPOSE}.${encoded}`));
  return `${encoded}.${encodeBytes(new Uint8Array(signature))}`;
}

export async function verifyAudienciasSession(value: string | null, now = Date.now()): Promise<boolean> {
  if (!value || value.length > 2048 || !audienciasSessionConfigured()) return false;
  try {
    const parts = value.split(".");
    if (parts.length !== 2 || parts[1].length !== 43) return false;
    const [encoded, signature] = parts;
    const key = await sessionKey();
    const valid = await crypto.subtle.verify("HMAC", key, decodeBytes(signature), new TextEncoder().encode(`${SESSION_PURPOSE}.${encoded}`));
    if (!valid) return false;
    const payload = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(decodeBytes(encoded)));
    const seconds = Math.floor(now / 1000);
    return payload?.v === 1 && payload.purpose === SESSION_PURPOSE &&
      Number.isSafeInteger(payload.iat) && Number.isSafeInteger(payload.exp) &&
      payload.iat <= seconds + 30 && payload.exp > seconds &&
      payload.exp - payload.iat === AUDIENCIAS_SESSION_TTL_SECONDS &&
      typeof payload.nonce === "string" && /^[A-Za-z0-9_-]{22}$/.test(payload.nonce);
  } catch { return false; }
}

export function getAudienciasCookie(header: string | null): string | null {
  if (!header || header.length > 16_384) return null;
  const prefix = `${AUDIENCIAS_SESSION_COOKIE}=`;
  const part = header.split(";").map((item) => item.trim()).find((item) => item.startsWith(prefix));
  return part ? part.slice(prefix.length) : null;
}

export async function audienciasRequestAuthStatus(requestHeaders: Pick<Headers, "get">): Promise<AudienciasAuthStatus> {
  if (accessEnabled()) {
    if (!accessConfigured()) return "unconfigured";
    return await accessIdentity(requestHeaders) ? "authorised" : "unauthorised";
  }
  const basic = audienciasAuthStatus(requestHeaders.get("authorization"));
  if (basic === "unconfigured") return basic;
  // Browsers use the signed session cookie. Retained native HTTP credentials cannot undo logout.
  const browserRequest = ["sec-fetch-site", "sec-fetch-mode", "sec-fetch-dest", "sec-fetch-user"]
    .some((name) => requestHeaders.get(name) !== null);
  if (!browserRequest && basic === "authorised") return basic;
  const session = getAudienciasCookie(requestHeaders.get("cookie"));
  if (!session) return "unauthorised";
  if (!audienciasSessionConfigured()) return "unconfigured";
  return await verifyAudienciasSession(session) ? "authorised" : "unauthorised";
}
