// Read-only cross-reference for the European funds profiles. Never forward a
// visitor's headers, query string or a URL supplied by the caller.
export const dynamic = "force-dynamic";
export const maxDuration = 40;

const funds = "https://fundos-europeus-pagina-um.pav-1969.chatgpt.site";
const firms = "https://empresas-em-rede.pav-1969.chatgpt.site";
const procurement = "https://o-estado-compra.pav-1969.chatgpt.site";
type Row = Record<string, unknown>;
function row(v: unknown): Row {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw Error("Row");
  return v as Row;
}
function list(v: unknown): Row[] {
  if (!Array.isArray(v)) throw Error("Table");
  return v.map(row);
}
const text = (v: unknown) => typeof v === "string" ? v.trim() : "";
function nipc(s: string) {
  if (!/^[56789]\d{8}$/.test(s)) return false;
  const n = s.slice(0, 8).split("").reduce((a, x, i) => a + Number(x) * (9 - i), 0);
  return (11 - n % 11) % 11 % 10 === Number(s[8]);
}
function integer(v: unknown) {
  if (typeof v !== "number" || !Number.isSafeInteger(v)) throw Error("Number");
  return v;
}
const money = (v: unknown) => v == null ? null : integer(v);
function reply(data: Row, status = 200) {
  return Response.json(data, { status, headers: {
    "Access-Control-Allow-Origin": funds,
    "Cache-Control": status === 200 ? "public, max-age=60, s-maxage=300" : "no-store",
    "X-Content-Type-Options": "nosniff",
  } });
}
async function read(url: string, absent = false): Promise<Row | null> {
  const res = await fetch(url, { redirect: "error", cache: "no-store",
    signal: AbortSignal.timeout(25000), headers: { Accept: "application/json" } });
  if (!res.headers.get("content-type")?.includes("application/json")) throw Error("Type");
  const data = row(await res.json());
  if (absent && res.status === 404 && !Object.keys(data).length) return null;
  if (!res.ok) throw Error("Source");
  return data;
}
function reference(v: unknown) {
  try {
    const url = new URL(text(v));
    if (url.protocol === "https:" && !url.username && !url.password &&
        ["publicacoes.mj.pt", "meu.registo.justica.gov.pt"].includes(url.hostname))
      return url.href;
  } catch { return ""; }
  return "";
}
async function company(k: string) {
  const r = await read(firms + "/data/profile?k=" + k + "&type=firm", true);
  if (!r) return { found: false };
  if (r.k !== k || !text(r.name)) throw Error("Company");
  const roles = list(r.roles).map(p => {
    if (p.k !== k || !text(p.personName) || !text(p.role)) throw Error("Role");
    return { name: text(p.personName), role: text(p.role), start: text(p.start), stop: text(p.stop),
      state: text(p.state), share: money(p.share), ref: text(p.ref), source: reference(p.source),
      person: /^[a-z][a-z0-9-]{0,39}$/.test(text(p.person)) ? text(p.person) : "",
      nominal: p.identity === "nominal" };
  });
  const holders = list(r.stakes).filter(p => p.k === k && nipc(text(p.holder))).map(p => ({
    name: text(p.name), holder: text(p.holder), role: "Sócio colectivo", start: text(p.start),
    stop: text(p.stop), share: money(p.share), ref: text(p.ref), source: reference(p.source),
    state: p.stop ? "anterior" : "documentada",
  }));
  const acts = list(r.acts).map(a => {
    if (a.k !== k) throw Error("Record");
    return { day: text(a.day), pub: text(a.pub), kind: text(a.kind),
      ref: text(a.ref), source: reference(a.source) };
  });
  return { found: true, name: text(r.name), born: text(r.born), closed: text(r.closed),
    cap: money(r.cap), roles: [...roles, ...holders], acts };
}
function parties(raw: unknown) {
  const a: unknown = JSON.parse(text(raw));
  if (!Array.isArray(a)) throw Error("Parties");
  return a.map(pair => {
    if (!Array.isArray(pair)) throw Error("Party");
    return { k: nipc(text(pair[0])) ? pair[0] as string : "", name: text(pair[1]) };
  });
}
async function contracts(k: string, side: string, year: string, sort: string, page: number) {
  const filter = new URLSearchParams({ [side]: k });
  if (year) {
    filter.set("from", year + "-01-01");
    filter.set("to", year + "-12-31");
  }
  const base = procurement + "/data/";
  const limit = 10;
  const [results, stats] = await Promise.all([
    read(base + "list?" + filter + "&limit=" + limit + "&offset=" + ((page-1)*limit) + "&sort=" + sort),
    read(base + "stats?" + side + "=" + k),
  ]);
  if (!results || !stats || typeof results.more !== "boolean") throw Error("Contracts");
  const seen = new Set<number>();
  const rows = list(results.rows).map(c => {
    const b = parties(c.b), s = parties(c.s);
    const buyer = b.some(x => x.k === k), supplier = s.some(x => x.k === k);
    const id = integer(c.id);
    if ((!buyer && !supplier) || (side === "s" && !supplier) || (side === "b" && !buyer) ||
        id <= 0 || seen.has(id) || (year && !text(c.pub).startsWith(year + "-")))
      throw Error("Contract identity");
    seen.add(id);
    return { id, b, s, buyer, supplier, pub: text(c.pub), sig: text(c.sig),
      amt: money(c.amt), title: text(c.title), proc: text(c.proc) || text(c.method),
      cpv: text(c.cpv), geo: text(c.geo), mods: integer(c.mods ?? 0) };
  });
  const groups = list(stats.groups);
  const years = Array.from(new Set(groups.map(g => text(g.k)).filter(y => /^\d{4}$/.test(y)))).sort().reverse();
  const totals = groups.filter(g => !year || g.k === year).reduce<{ n: number; cents: number; known: number }>(
    (a, g) => ({ n: a.n + integer(g.n), cents: a.cents + (money(g.v) ?? 0), known: a.known + integer(g.known) }),
    { n: 0, cents: 0, known: 0 }
  );
  if (rows.length !== Math.max(0, Math.min(limit, totals.n - (page - 1) * limit)) ||
      results.more !== (totals.n > page * limit) || totals.known > totals.n)
    throw Error("Changing edition");
  return { ...totals, years, rows, more: results.more, page, limit };
}
export async function GET(req: Request) {
  const query = new URL(req.url).searchParams;
  const k = query.get("nipc") ?? "";
  const source = query.get("fonte");
  const side = query.get("parte") ?? "q";
  const year = query.get("ano") ?? "";
  const sort = query.get("ordem") ?? "recent";
  const page = Number(query.get("pagina") ?? 1);
  if (!nipc(k) || !["rede", "base"].includes(source ?? "") || !["s","b","q"].includes(side) ||
      !["recent","amount","old","signed"].includes(sort) || (year && !/^20\d\d$/.test(year)) ||
      !Number.isSafeInteger(page) || page < 1 || page > 500000)
    return reply({ error: "Consulta inválida." }, 400);
  try {
    const data = source === "rede" ? await company(k) : await contracts(k, side, year, sort, page);
    return reply({ nipc: k, source, checked: new Date().toISOString(), ...data });
  } catch {
    return reply({ error: "Não foi possível confirmar os registos desta fonte." }, 503);
  }
}
