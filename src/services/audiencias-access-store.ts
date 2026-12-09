/** Edge-compatible, server-only access control. No client imports. */
export const ACCESS_COOKIE = "__Secure-p1_audiencias_access";
export const ACCESS_TTL = 8 * 60 * 60;
export const ACCESS_ADMIN = "pavieira@paginaum.pt";
export type AccessUser = { email: string; status: "pending" | "approved" | "revoked"; generation: string; requestedAt: string; changedAt: string };
export type AccessIdentity = { email: string; role: "admin" | "reader"; generation: string };

export function accessEnabled() { return process.env.AUDIENCIAS_ACCESS_ENABLED === "true"; }
export function accessConfigured() {
  return !!process.env.KV_REST_API_URL?.trim().startsWith("https://") &&
    !!process.env.KV_REST_API_TOKEN && !!process.env.POSTMARK_SERVER_TOKEN &&
    !!process.env.AUDIENCIAS_ACCESS_NAMESPACE &&
    /^[a-zA-Z0-9_-]{1,60}$/.test(process.env.AUDIENCIAS_ACCESS_NAMESPACE);
}
export function accessKey(suffix: string) {
  // Preview and production never share a namespace, even if credentials are inherited.
  const environment = process.env.VERCEL_ENV === "production" ? "prod" : "test";
  return "p1:audiencia:access:v2:" + environment + ":" + process.env.AUDIENCIAS_ACCESS_NAMESPACE + ":" + suffix;
}
export async function accessRedis(command: (string | number)[]): Promise<unknown> {
  if (!accessConfigured()) throw new Error("Access service not configured");
  const response = await fetch(process.env.KV_REST_API_URL!.trim().replace(/\/+$/, "") + "/pipeline", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(4000),
    headers: { Authorization: "Bearer " + process.env.KV_REST_API_TOKEN!.trim(), "Content-Type": "application/json" },
    body: JSON.stringify([command]),
  });
  if (!response.ok) throw new Error("Access store unavailable");
  const data = await response.json();
  if (!Array.isArray(data) || data.length !== 1 || !data[0] || typeof data[0] !== "object" || data[0].error || !("result" in data[0])) throw new Error("Access store unavailable");
  return data[0].result;
}
export function randomHex(bytes: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, "0")).join("");
}
export async function accessHash(value: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))), b => b.toString(16).padStart(2, "0")).join("");
}
export function normalEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_{}|~-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email) ? email : null;
}
export async function getAccessUser(email: string): Promise<AccessUser | null> {
  const raw = await accessRedis(["HGET", accessKey("users"), email]);
  if (typeof raw !== "string") return null;
  const user = JSON.parse(raw) as AccessUser;
  if (user.email !== email || !["pending", "approved", "revoked"].includes(user.status) || typeof user.generation !== "string") throw new Error("Invalid access record");
  return user;
}
function sessionToken(headers: Pick<Headers, "get">) {
  const cookie = headers.get("cookie");
  if (!cookie || cookie.length > 16384) return null;
  const token = cookie.split(";").map(c => c.trim()).find(c => c.startsWith(ACCESS_COOKIE + "="))?.slice(ACCESS_COOKIE.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}
export async function accessIdentity(headers: Pick<Headers, "get">): Promise<AccessIdentity | null> {
  if (!accessEnabled() || !accessConfigured()) return null;
  const token = sessionToken(headers);
  if (!token) return null;
  try {
    const raw = await accessRedis(["GET", accessKey("session:" + await accessHash(token))]);
    if (typeof raw !== "string") return null;
    const session = JSON.parse(raw) as AccessIdentity;
    if (normalEmail(session.email) !== session.email) return null;
    if (session.email === ACCESS_ADMIN && session.role === "admin" && session.generation === "admin") return session;
    if (session.role !== "reader" || session.email === ACCESS_ADMIN) return null;
    // Every request checks current approval and generation. No cached authorisations.
    const user = await getAccessUser(session.email);
    return user?.status === "approved" && user.generation === session.generation ? session : null;
  } catch { return null; } // fail closed during storage outages
}
export async function createAccessSession(identity: AccessIdentity) {
  const token = randomHex(32);
  const result = await accessRedis(["SET", accessKey("session:" + await accessHash(token)), JSON.stringify(identity), "EX", ACCESS_TTL, "NX"]);
  if (result !== "OK") throw new Error("Session not saved");
  return token;
}
export async function deleteAccessSession(headers: Pick<Headers, "get">) {
  const token = sessionToken(headers);
  if (token) await accessRedis(["DEL", accessKey("session:" + await accessHash(token))]);
}
