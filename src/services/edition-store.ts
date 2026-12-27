import "server-only";
import { editionDb } from "./edition-db";

import { records } from "./edition-driver";
const active = " (until_ms=0 OR until_ms>unixepoch()*1000) ";

function writable() {
  if (process.env.VERCEL_ENV !== "production") throw Error("No edition writes outside production");
}

// Server code constructs the keys. Do not expose a generic store route.
// The schema and the original copies are verified before switching readers.
export const { many, entry, compareValues } = records(editionDb, writable);

export async function fields(keys: string[]) {
  if (!keys.length) return [];
  const [rows] = await editionDb({
    sql: "SELECT k,f,v FROM p1_store_v1 WHERE " + active +
      " AND k IN (" + keys.map(() => "?").join(",") + ") ORDER BY k,f",
    args: keys,
  });
  return keys.map(k => rows.filter(row => row[0] === k).map(([, f, v]) => [f, v] as [string, string]));
}

export async function saveEntry(key: string, value: string, field = "", seconds = 0) {
  writable();
  const rev = crypto.randomUUID();
  const [rows] = await editionDb({
    sql: `INSERT INTO p1_store_v1(k,f,v,until_ms,rev) VALUES(?,?,?,?,?)
      ON CONFLICT(k,f) DO UPDATE SET previous=CASE WHEN excluded.until_ms=0 THEN v END,
      v=excluded.v,until_ms=excluded.until_ms,rev=excluded.rev RETURNING rev`,
    args: [key, field, value, String(seconds ? Date.now() + seconds * 1000 : 0), rev],
  });
  if (rows[0]?.[0] !== rev) throw Error("Unconfirmed edition change");
}

export async function saveRevision(key: string, expected: string, value: string) {
  writable();
  const revision = crypto.randomUUID();
  const [rows] = await editionDb({
    sql: "UPDATE p1_store_v1 SET previous=v,v=?,rev=? WHERE k=? AND f='' AND rev=? RETURNING rev",
    args: [value, revision, key, expected],
  });
  return rows[0]?.[0] === revision ? revision : null;
}

export async function increment(key: string, field = "", seconds = 0) {
  writable();
  const now = Date.now();
  const [rows] = await editionDb({
    sql: `INSERT INTO p1_store_v1(k,f,v,until_ms,rev) VALUES(?,?,'1',?,?)
      ON CONFLICT(k,f) DO UPDATE SET
        v=CASE WHEN until_ms>0 AND until_ms<=? THEN '1' ELSE CAST(CAST(v AS INTEGER)+1 AS TEXT) END,
        until_ms=CASE WHEN until_ms>0 AND until_ms<=? THEN excluded.until_ms ELSE until_ms END,
        rev=excluded.rev WHERE v<>'' AND v NOT GLOB '*[^0-9]*' RETURNING v`,
    args: [key, field, String(seconds ? now + seconds * 1000 : 0), crypto.randomUUID(), String(now), String(now)],
  });
  const n = Number(rows[0]?.[0]);
  if (!Number.isSafeInteger(n) || n < 1) throw Error("Invalid edition counter");
  return n;
}
