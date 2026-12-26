import { randomUUID, createHash } from "node:crypto";

export type Operation = "update" | "restore" | "scheduled";
export type Outcome =
  | "published"
  | "unchanged"
  | "partial"
  | "failed"
  | "restored";
export type Job = {
  id: string;
  action: Operation;
  requested: string;
  started?: string;
  target?: string;
  // Binds a direct, explicitly requested manual pass to its reservation.
  run?: string;
};
export type Check = { at: string; hash?: string; error?: string };
export type Receipt = Job & {
  at: string;
  outcome: Outcome;
  edition?: string;
  digest?: string;
  records?: number;
  added?: number;
  sourceDate?: string;
  reason?: string;
  proof?: string;
};
export type State = { job?: Job; history: Receipt[]; check?: Check };
export const success = (r: Receipt) =>
  ["published", "unchanged", "restored"].includes(r.outcome);
export const day = (at: string) =>
  new Date(at).toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });
export function current(s: State, now = new Date().toISOString()) {
  const last = s.history[0];
  return !!(
    last &&
    success(last) &&
    day(last.at) === day(now) &&
    !s.check?.error &&
    s.check?.hash === last.proof
  );
}
export function recoverable(s: State) {
  const rows = s.history.filter(success);
  return rows.filter(
    (x, i) =>
      i > 0 &&
      x.digest !== rows[0].digest &&
      rows.findIndex((y) => y.digest === x.digest) === i
  );
}
export function expire(s: State, at = new Date().toISOString()): State {
  const j = s.job;
  if (!j?.started || Date.parse(at) - Date.parse(j.started) < 3 * 3600000)
    return s;
  return {
    ...s,
    job: undefined,
    history: [
      { ...j, at, outcome: "failed" as const, reason: "expired" },
      ...s.history,
    ].slice(0, 30),
  };
}
export function enqueue(s: State, target?: string): State {
  if (s.job) throw Error("busy");
  if (target && !recoverable(s).some((x) => x.id === target))
    throw Error("target");
  return {
    ...s,
    job: {
      action: target ? "restore" : "update",
      target,
      id: randomUUID(),
      requested: new Date().toISOString(),
    },
  };
}
export function claim(s: State, scheduled: boolean): State {
  if (s.job?.started || (!s.job && !scheduled)) throw Error("busy");
  const at = new Date().toISOString();
  return {
    ...s,
    job: {
      ...(s.job || { id: randomUUID(), requested: at, action: "scheduled" }),
      started: at,
    },
  };
}
export function isManualRun(run: unknown): run is string {
  return typeof run === "string" && /^manual-[a-zA-Z0-9._:+-]{1,113}$/.test(run);
}
export function claimManual(s: State, run: string): State {
  if (!isManualRun(run)) throw Error("run");
  if (s.history.some((r) => r.run === run)) throw Error("recorded");
  // Respect active reservations and restore requests. An existing pending
  // update can be consumed without replacing its id or original request date.
  if (s.job && (s.job.started || s.job.action !== "update" || s.job.run))
    throw Error("busy");
  const next = claim(s.job ? s : enqueue(s), false);
  return { ...next, job: { ...next.job!, run } };
}
export const reasons: Record<string, string> = {
  source: "Fonte indisponível ou incompleta",
  validation: "Falha de validação",
  access: "Acesso à publicação indisponível",
  readback: "Edição pública por confirmar",
  snapshot: "Versão anterior indisponível",
  expired: "Tempo de execução excedido",
  review: "Revisão editorial pendente",
  cancelled: "Pedido cancelado",
  other: "Consultar o relatório da rotina",
};
export function finish(s: State, r: Receipt, check?: Check): State {
  const j = s.job;
  if (!j?.started || j.id !== r.id) throw Error("lease");
  if (j.run && j.run !== r.run) throw Error("run");
  const at = new Date().toISOString();
  const entry: Receipt = { ...j, at, outcome: r.outcome };
  const identifier = /^[a-zA-Z0-9._:+-]{1,120}$/;
  if (r.run && identifier.test(r.run)) entry.run = r.run;
  if (success(r)) {
    if (
      !check?.hash ||
      check.hash !== r.proof ||
      !r.edition ||
      !identifier.test(r.edition) ||
      !r.digest ||
      !/^[a-f0-9]{64}$/.test(r.digest) ||
      !Number.isSafeInteger(r.records) ||
      Number(r.records) < 1 ||
      !Number.isSafeInteger(r.added) ||
      Number(r.added) < 0 ||
      Number(r.added) > Number(r.records) ||
      !r.sourceDate ||
      !/^\d{4}(-\d{2}){0,2}$/.test(r.sourceDate)
    )
      throw Error("evidence");
    if ((j.action === "restore") !== (r.outcome === "restored"))
      throw Error("action");
    if (
      j.action === "restore" &&
      !recoverable(s).some(
        (x) =>
          x.id === j.target && x.digest === r.digest && x.records === r.records
      )
    )
      throw Error("target");
    const last = s.history.find(success);
    if (
      r.outcome === "unchanged" &&
      (r.added !== 0 || (last && last.digest !== r.digest))
    )
      throw Error("changed");
    Object.assign(entry, {
      edition: r.edition,
      digest: r.digest,
      records: r.records,
      added: r.added,
      sourceDate: r.sourceDate,
      proof: r.proof,
    });
  } else {
    if (
      !["partial", "failed"].includes(r.outcome) ||
      !r.reason ||
      !Object.hasOwn(reasons, r.reason)
    )
      throw Error("outcome");
    entry.reason = r.reason;
  }
  return {
    history: [entry, ...s.history].slice(0, 30),
    check: check || s.check,
  };
}
export async function inspect(url: string): Promise<Check> {
  const at = new Date().toISOString();
  try {
    const res = await fetch(url, {
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(26000),
    });
    if (res.status !== 200) return { at, error: "HTTP " + res.status };
    const raw = Buffer.from(await res.arrayBuffer());
    if (!raw.length || raw.length > 32 * 1024 * 1024) throw Error();
    let bytes = raw;
    if (url.endsWith(".chatgpt.site/")) {
      const data = raw
        .toString()
        .match(
          /<script id="data" type="application\/json">([\s\S]*?)<\/script>/
        )?.[1];
      if (!data || !JSON.parse(data).films?.length) throw Error();
      bytes = Buffer.from(data);
    } else if (url.endsWith("/data.js")) {
      if (!raw.toString().trimStart().startsWith("window.SAD_DATA"))
        throw Error();
    } else {
      const data = JSON.parse(raw.toString());
      if (
        !data ||
        typeof data !== "object" ||
        data.error ||
        !Object.keys(data).length
      )
        throw Error();
      if (
        url.endsWith("/edicao-publica") &&
        (!data.sha256 || !data.recordCount)
      )
        throw Error();
    }
    return { at, hash: createHash("sha256").update(bytes).digest("hex") };
  } catch {
    return { at, error: "Leitura indisponível ou formato inválido" };
  }
}

// Compare and swap per project. A concurrent task can never overwrite another lease.
export class Store {
  readonly catalog: Record<string, { probe: string }>;
  private readonly url: string;
  private readonly token: string;
  constructor(
    catalog: Record<string, { probe: string }>,
    url = process.env.KV_REST_API_URL,
    token = process.env.KV_REST_API_TOKEN
  ) {
    if (!url || !token || !url.startsWith("https://")) throw Error("config");
    this.catalog = catalog;
    this.url = url;
    this.token = token;
  }
  key(slug: string) {
    if (
      !Object.hasOwn(this.catalog, slug) ||
      slug === "corpus" ||
      !/^[a-z0-9-]+$/.test(slug)
    )
      throw Error("slug");
    return "datapolis:v1:" + slug;
  }
  private async request(commands: string[][]) {
    const res = await fetch(this.url + "/pipeline", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + this.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error("storage");
    const replies = (await res.json()) as { result: unknown; error?: string }[];
    if (
      !Array.isArray(replies) ||
      replies.length !== commands.length ||
      replies.some((r) => r.error)
    )
      throw Error("storage");
    return replies.map((r) => r.result);
  }
  async read(slugs: string[]) {
    const [raws] = await this.request([
      ["MGET", ...slugs.map((k) => this.key(k))],
    ]);
    if (!Array.isArray(raws) || raws.length !== slugs.length)
      throw Error("storage");
    return slugs.map((slug, i) => {
      const raw = raws[i];
      if (raw !== null && typeof raw !== "string") throw Error("storage");
      const state: State = raw ? JSON.parse(raw) : { history: [] };
      return { slug, raw: raw || "", state: expire(state) };
    });
  }
  async change(slugs: string[], fn: (s: State, slug: string) => State | null) {
    const rows = await this.read(slugs);
    const edits = rows
      .map(({ slug, raw, state }) => ({ slug, raw, state: fn(state, slug) }))
      .filter((x) => x.state);
    if (!edits.length) return [];
    const results = await this.request(
      edits.map(({ slug, raw, state }) => [
        "EVAL",
        "if (redis.call('get',KEYS[1]) or '') ~= ARGV[1] then return 0 end redis.call('set',KEYS[1],ARGV[2]) return 1",
        "1",
        this.key(slug),
        raw,
        JSON.stringify(state),
      ])
    );
    return edits
      .filter((_, i) => Number(results[i]) === 1)
      .map((x) => ({ slug: x.slug, state: x.state! }));
  }
}
