/** Request guards for the audience login/logout endpoints. Server only. */
export class AudienciasLoginError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    Object.setPrototypeOf(this, AudienciasLoginError.prototype);
  }
}

export function requireAudienciasOrigin(request: Request): void {
  if (request.headers.get("origin") !== new URL(request.url).origin) {
    throw new AudienciasLoginError("Não foi possível validar a origem do pedido.", 403);
  }
}

export async function readAudienciasCredentials(request: Request): Promise<{ username: string; password: string }> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new AudienciasLoginError("Formato de pedido inválido.", 415);
  }
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > 4096)) throw new AudienciasLoginError("O pedido excede o tamanho permitido.", 413);
  if (!request.body) throw new AudienciasLoginError("Preencha o nome de utilizador e a palavra-passe.", 400);
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const chunks: string[] = [];
  let total = 0;
  const deadline = Date.now() + 5000;
  try {
    while (true) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new AudienciasLoginError("O pedido demorou demasiado. Tente novamente.", 408);
      let timeout: ReturnType<typeof setTimeout> | undefined;
      const part = await Promise.race([
        reader.read(),
        new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(new AudienciasLoginError("O pedido demorou demasiado. Tente novamente.", 408)), remaining); }),
      ]).finally(() => { if (timeout) clearTimeout(timeout); });
      if (part.done) break;
      total += part.value.byteLength;
      if (total > 4096) throw new AudienciasLoginError("O pedido excede o tamanho permitido.", 413);
      chunks.push(decoder.decode(part.value, { stream: true }));
    }
    chunks.push(decoder.decode());
    const body = JSON.parse(chunks.join(""));
    if (!body || typeof body.username !== "string" || typeof body.password !== "string" ||
      !body.username || !body.password || body.username.length > 254 || body.password.length > 1024 || body.username.includes(":")) {
      throw new AudienciasLoginError("Preencha o nome de utilizador e a palavra-passe.", 400);
    }
    return { username: body.username, password: body.password };
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    if (error instanceof AudienciasLoginError) throw error;
    throw new AudienciasLoginError("Formato de pedido inválido.", 400);
  } finally { reader.releaseLock(); }
}

const attempts = new Map<string, { count: number; reset: number }>();
const WINDOW_SECONDS = 600;

/** Use the existing Redis for a distributed limit; bounded memory is the outage fallback. */
export async function checkAudienciasLoginRate(request: Request): Promise<void> {
  const bucket = Math.floor(Date.now() / (WINDOW_SECONDS * 1000));
  const address = (request.headers.get("x-vercel-forwarded-for") || request.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim().slice(0, 100);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${bucket}:${address}`));
  const suffix = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const key = `audiencias:v1:login:${bucket}:${suffix}`;
  const now = Date.now();
  let local = attempts.get(key);
  if (!local || local.reset <= now) {
    local = { count: 0, reset: (bucket + 1) * WINDOW_SECONDS * 1000 };
    if (attempts.size >= 1000) attempts.delete(attempts.keys().next().value as string);
    attempts.set(key, local);
  }
  local.count++;
  let count = local.count;
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (url && token) {
    try {
      const response = await fetch(url, {
        method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2000),
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(["EVAL", "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]); end; return n", 1, key, WINDOW_SECONDS * 2]),
      });
      if (response.ok) {
        const body = await response.json();
        if (typeof body.result === "number" && Number.isSafeInteger(body.result)) count = Math.max(count, body.result);
      }
    } catch { /* The in-process limit still applies while Redis is unavailable. */ }
  }
  if (count > 20) throw new AudienciasLoginError("Foram efectuadas várias tentativas de entrada. Aguarde alguns minutos.", 429);
}
