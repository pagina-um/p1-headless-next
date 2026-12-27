// Never log the body of a storage response. It can contain command arguments.
export function writeFailureReason(error: unknown, status: number): string {
  const message = typeof error === "string" ? error : "";
  if (/db capacity|storage quota|database (?:size|capacity)|max(?:imum)? data size|out of memory|\bOOM\b|maxmemory/i.test(message))
    return "capacity";
  if (/max (?:single )?record size|value too large/i.test(message)) return "record-size";
  if (/max request size|request too large/i.test(message) || status === 413) return "request-size";
  if (/max (?:daily |monthly )?requests? limit|monthly (?:commands?|requests?)|command quota/i.test(message))
    return "request-quota";
  if (/bandwidth|transfer limit/i.test(message)) return "bandwidth";
  if (/rate limit|too many requests|throttl/i.test(message) || status === 429) return "throttled";
  if (/READONLY|read.only/i.test(message)) return "read-only";
  if (/NOAUTH|WRONGPASS|NOPERM|unauthori[sz]ed|forbidden|permission|invalid token/i.test(message) || status === 401 || status === 403)
    return "access";
  if (/budget|billing|payment|spend limit|suspended/i.test(message)) return "account";
  if (/replica|no leader|tryagain|clusterdown|unavailable/i.test(message)) return "availability";
  if (/wrongtype|syntax error|wrong number of arguments|unknown command/i.test(message)) return "command";
  return "unclassified";
}

export class KVWriteError extends Error {
  constructor(error: unknown, status: number) {
    super(`KV write rejected (${status}, ${writeFailureReason(error, status)})`);
    this.name = "KVWriteError";
    Object.setPrototypeOf(this, KVWriteError.prototype);
  }
}
