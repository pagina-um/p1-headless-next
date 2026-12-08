/** Shared by the Edge middleware and server route. Never import from client code. */
export const AUDIENCIAS_PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Vary": "Authorization",
};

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
