import "server-only";

// Internal queries use static SQL and bind all data as text. Dates are ISO.
type Query = { sql: string; args?: string[] };
type Reply = { type: string; response?: { type: string; result?: { rows?: unknown[] } } };

export async function editionDb(...queries: Query[]): Promise<string[][][]> {
  const token = process.env.MYSQL_TURSO_AUTH_TOKEN?.trim();
  const url = new URL((process.env.MYSQL_TURSO_DATABASE_URL || "").trim().replace(/^libsql:/, "https:"));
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
