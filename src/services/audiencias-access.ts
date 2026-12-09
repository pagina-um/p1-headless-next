/** Node route helpers for individual passwordless audience access. */
import { ACCESS_ADMIN, accessConfigured, accessEnabled, accessHash, accessKey, accessRedis, getAccessUser, randomHex, type AccessIdentity, type AccessUser } from "./audiencias-access-store";
import { AudienciasLoginError, requireAudienciasOrigin } from "./audiencias-login";
const CHALLENGE_TTL = 600;
const RATE_SCRIPT = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]); end; return n";
const VERIFY_SCRIPT = "local x=redis.call('GET',KEYS[1]); if not x then return 0 end; local d=cjson.decode(x); if d.hash==ARGV[1] then redis.call('DEL',KEYS[1]); return 1 end; d.attempts=d.attempts+1; local ttl=redis.call('PTTL',KEYS[1]); if d.attempts>=5 or ttl<=0 then redis.call('DEL',KEYS[1]); else redis.call('SET',KEYS[1],cjson.encode(d),'PX',ttl); end; return 0";
const REGISTER_SCRIPT = "local u=redis.call('HGET',KEYS[1],ARGV[1]); if u then return u end; if redis.call('HLEN',KEYS[1])>=500 then return false end; redis.call('HSET',KEYS[1],ARGV[1],ARGV[2]); return ARGV[2]";
const CHANGE_SCRIPT = "local raw=redis.call('HGET',KEYS[1],ARGV[1]); if not raw then return 0 end; local u=cjson.decode(raw); if u.status==ARGV[2] then return 2 end; local previous=u.status; u.status=ARGV[2]; u.generation=ARGV[3]; u.changedAt=ARGV[4]; redis.call('HSET',KEYS[1],ARGV[1],cjson.encode(u)); redis.call('LPUSH',KEYS[2],cjson.encode({email=ARGV[1],previous=previous,status=ARGV[2],at=ARGV[4]})); redis.call('LTRIM',KEYS[2],0,999); return 1";

export function requireAccessConfig() {
  if (!accessEnabled() || !accessConfigured()) throw new AudienciasLoginError("O serviço de acessos individuais ainda não está configurado.", 503);
}
export async function accessBody(request: Request) {
  requireAudienciasOrigin(request);
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json" || !request.body) throw new AudienciasLoginError("Pedido inválido.", 400);
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > 2048)) throw new AudienciasLoginError("Pedido demasiado extenso.", 413);
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let body = "", size = 0;
  const deadline = Date.now() + 5000;
  try {
    while (true) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new AudienciasLoginError("Pedido demasiado demorado.", 408);
      let timer: ReturnType<typeof setTimeout> | undefined;
      const part = await Promise.race([reader.read(), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new AudienciasLoginError("Pedido demasiado demorado.", 408)), remaining); })]).finally(() => { if (timer) clearTimeout(timer); });
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 2048) throw new AudienciasLoginError("Pedido demasiado extenso.", 413);
      body += decoder.decode(part.value, { stream: true });
    }
    const result = JSON.parse(body + decoder.decode());
    if (!result || typeof result !== "object" || Array.isArray(result)) throw new Error("Invalid body");
    return result as Record<string, unknown>;
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    if (error instanceof AudienciasLoginError) throw error;
    throw new AudienciasLoginError("Pedido inválido.", 400);
  } finally { reader.releaseLock(); }
}
async function rate(key: string, limit: number, seconds: number) {
  const n = await accessRedis(["EVAL", RATE_SCRIPT, 1, accessKey("rate:" + key), seconds]);
  if (typeof n !== "number") throw new Error("Rate limiter unavailable");
  if (n > limit) throw new AudienciasLoginError("Demasiadas tentativas. Tenta novamente mais tarde.", 429);
}
async function requestIP(request: Request) {
  return accessHash((request.headers.get("x-vercel-forwarded-for") || "unknown").split(",")[0].trim().slice(0, 100));
}
async function mail(to: string, subject: string, text: string) {
  // Use the journal's existing transactional mail provider and verified sender.
  // Never log addresses, codes, response bodies, or credentials.
  if (process.env.VERCEL_ENV === "preview" && to !== ACCESS_ADMIN) throw new Error("Preview recipient not permitted");
  const response = await fetch("https://api.postmarkapp.com/email", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { Accept: "application/json", "X-Postmark-Server-Token": process.env.POSTMARK_SERVER_TOKEN!, "Content-Type": "application/json" },
    body: JSON.stringify({ From: "Página UM <" + (process.env.EMAIL_FROM_ADDRESS || "geral@paginaum.pt") + ">", To: to,
      Subject: (process.env.VERCEL_ENV === "preview" ? "[TESTE] " : "") + subject, TextBody: text, MessageStream: "outbound", TrackOpens: false, TrackLinks: "None" }),
  });
  if (!response.ok) throw new Error("Mail provider unavailable");
  const result = await response.json();
  if (result.ErrorCode !== 0) throw new Error("Mail provider unavailable");
}
export async function sendAccessCode(request: Request, email: string) {
  if (process.env.VERCEL_ENV === "preview" && email !== ACCESS_ADMIN) throw new AudienciasLoginError("Nesta versão de teste, só a direcção pode receber códigos.", 403);
  const key = await accessHash(email);
  await rate("send:ip:" + await requestIP(request), 8, 600);
  await rate("send:email:" + key, 3, 600);
  await rate(email === ACCESS_ADMIN ? "send:admin" : "send:global", email === ACCESS_ADMIN ? 12 : 50, 3600);
  // 48-bit random code. Stored as a digest, never sent to client or logged.
  const code = randomHex(6);
  const digest = await accessHash(email + ":" + code);
  const challenge = accessKey("code:" + key);
  const result = await accessRedis(["SET", challenge, JSON.stringify({ hash: digest, attempts: 0 }), "EX", CHALLENGE_TTL]);
  if (result !== "OK") throw new Error("Code not saved");
  await mail(email, "PÁGINA UM | Código de acesso à Audiência", "Código de utilização única: " + code.toUpperCase() + "\n\nIntroduz o código na página de entrada. Válido por 10 minutos. Não partilhes este código. Se não pediste acesso, ignora esta mensagem.");
}
export async function verifyAccessCode(request: Request, email: string, rawCode: unknown): Promise<{ identity?: AccessIdentity; message?: string }> {
  await rate("verify:ip:" + await requestIP(request), 30, 600);
  if (typeof rawCode !== "string" || rawCode.length > 32) throw new AudienciasLoginError("Código inválido ou expirado.", 400);
  const code = rawCode.trim().toLowerCase().replace(/[\s-]/g, "");
  if (!/^[a-f0-9]{12}$/.test(code)) throw new AudienciasLoginError("Código inválido ou expirado.", 400);
  const key = await accessHash(email);
  const valid = await accessRedis(["EVAL", VERIFY_SCRIPT, 1, accessKey("code:" + key), await accessHash(email + ":" + code)]);
  if (valid !== 1) throw new AudienciasLoginError("Código inválido ou expirado.", 401);
  if (email === ACCESS_ADMIN) return { identity: { email, role: "admin", generation: "admin" } };
  let user = await getAccessUser(email);
  if (!user) {
    const now = new Date().toISOString();
    const pending: AccessUser = { email, status: "pending", generation: randomHex(16), requestedAt: now, changedAt: now };
    const raw = await accessRedis(["EVAL", REGISTER_SCRIPT, 1, accessKey("users"), email, JSON.stringify(pending)]);
    if (typeof raw !== "string") throw new AudienciasLoginError("Não foi possível registar o pedido. Contacta a direcção.", 503);
    user = JSON.parse(raw) as AccessUser;
  }
  if (user.status === "approved") return { identity: { email, role: "reader", generation: user.generation } };
  if (user.status === "revoked") return { message: "O acesso não está autorizado. Contacta a direcção." };
  const notified = accessKey("notified:" + key);
  if (await accessRedis(["SET", notified, "sending", "EX", 120, "NX"]) === "OK") {
    try {
      await mail(ACCESS_ADMIN, "PÁGINA UM | Novo pedido de acesso à Audiência", "Pedido com endereço de e-mail confirmado: " + email + "\n\nEntra na área de administração da Audiência para aprovar ou recusar o pedido. https://paginaum.pt/audiencias/administracao\n\nNenhum acesso é concedido automaticamente.");
      await accessRedis(["SET", notified, "sent", "EX", 2592000]);
    } catch {
      await accessRedis(["DEL", notified]).catch(() => undefined);
      return { message: "Pedido registado. Não foi possível enviar a notificação; volta a confirmar o e-mail mais tarde ou contacta a direcção." };
    }
  }
  return { message: "Pedido registado. Aguarda a autorização da direcção. Depois, entra com um novo código." };
}
export async function listAccessUsers(): Promise<AccessUser[]> {
  const raw = await accessRedis(["EVAL", "return redis.call('HVALS',KEYS[1])", 1, accessKey("users")]);
  if (!Array.isArray(raw)) throw new Error("Invalid access list");
  return raw.map(value => JSON.parse(String(value)) as AccessUser).sort((a,b) => b.requestedAt.localeCompare(a.requestedAt));
}
export async function changeAccess(email: string, status: "approved" | "revoked") {
  if (email === ACCESS_ADMIN) throw new AudienciasLoginError("Não é possível alterar o administrador.", 400);
  const updated = await accessRedis(["EVAL", CHANGE_SCRIPT, 2, accessKey("users"), accessKey("audit"), email, status, randomHex(16), new Date().toISOString()]);
  if (updated === 2) return { notified: true };
  if (updated !== 1) throw new AudienciasLoginError("Pedido não encontrado.", 404);
  // The persisted change remains valid even when optional delivery fails.
  if (status === "approved") {
    try { await mail(email, "PÁGINA UM | Acesso à Audiência autorizado", "O teu acesso foi aprovado. Entra em https://paginaum.pt/audiencias/entrar e pede um novo código de utilização única."); }
    catch { return { notified: false }; }
  }
  return { notified: true };
}
