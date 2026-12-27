// Internal queries use static SQL and bind all data as text. Dates are ISO.
type Query = { sql: string; args?: string[] };
type Reply = { type: string; response?: { type: string; result?: { rows?: unknown[] } } };

export async function sendQueries(origin: string, token: string, queries: Query[]): Promise<string[][][]> {
  const url = new URL(origin.trim().replace(/^libsql:/, "https:"));
  if (!token || url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
    throw Error("Edition database configuration unavailable");
  const requests = queries.map(({ sql, args }) => ({
    type: "execute", stmt: { sql, args: (args ?? []).map(value => ({ type: "text", value })) },
  }));
  const r = await fetch(url.href.replace(/\/+$/, "") + "/v2/pipeline", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ requests: [...requests, { type: "close" }] }),
  });
  if (!r.ok) throw Error("Edition database unavailable");
  const replies: Reply[] = (await r.json()).results;
  if (!Array.isArray(replies) || replies.length !== requests.length + 1 ||
      replies.some(reply => reply?.type !== "ok"))
    throw Error("Edition database query failed");
  return replies.slice(0, -1).map(reply => {
    const rows = reply.response?.result?.rows;
    if (reply.response?.type !== "execute" || !Array.isArray(rows))
      throw Error("Unexpected edition response");
    return rows.map(row => {
      if (!Array.isArray(row)) throw Error("Unexpected edition row");
      return row.map(cell => {
        if (cell?.type !== "text" || typeof cell.value !== "string")
          throw Error("Unexpected edition cell");
        return cell.value as string;
      });
    });
  });
}

type Edit = { key: string; expected: string | null; value: string };
const active = " (until_ms=0 OR until_ms>unixepoch()*1000) ";

export function records(editionDb: (...queries: Query[]) => Promise<string[][][]>, writable: () => void) {
  async function many(keys: string[]): Promise<(string | null)[]> {
    if (!keys.length) return [];
    const [rows] = await editionDb({
      sql: "SELECT k,v FROM p1_store_v1 WHERE f='' AND " + active +
        " AND k IN (" + keys.map(() => "?").join(",") + ")",
      args: keys,
    });
    const result = new Map(rows.map(([k, v]) => [k, v]));
    return keys.map(k => result.get(k) ?? null);
  }

  async function entry(key: string, field = "") {
    const [rows] = await editionDb({
      sql: "SELECT v,rev FROM p1_store_v1 WHERE k=? AND f=? AND " + active,
      args: [key, field],
    });
    return rows.length ? { value: rows[0][0], revision: rows[0][1] } : null;
  }

  // One conditional statement per project, as with the previous per-project leases.
  async function compareValues(edits: Edit[]) {
    writable();
    if (!edits.length) return [];
    const queries = edits.map(({ key, expected, value }): Query => {
      const rev = crypto.randomUUID();
      return expected === null ? {
        sql: "INSERT INTO p1_store_v1(k,f,v,rev) VALUES(?,'',?,?) ON CONFLICT(k,f) DO NOTHING RETURNING k",
        args: [key, value, rev],
      } : {
        sql: "UPDATE p1_store_v1 SET previous=v,v=?,rev=? WHERE k=? AND f='' AND v=? RETURNING k",
        args: [value, rev, key, expected],
      };
    });
    const result = await editionDb(...queries);
    return result.map((rows,i) => rows[0]?.[0] === edits[i].key);
  }

  return { entry, many, compareValues };
}

// The runner accepts a Turso binding supplied by the operator's secure environment.
// Refuse legacy endpoints instead of sending credentials to the wrong service.
export function runnerStore(origin: string, token: string) {
  const url = new URL(origin.replace(/^libsql:/,"https:"));
  if (!url.hostname.endsWith(".turso.io") || url.pathname !== "/" || !token) throw Error("config");
  return records((...queries) => sendQueries(origin,token,queries), () => {});
}
