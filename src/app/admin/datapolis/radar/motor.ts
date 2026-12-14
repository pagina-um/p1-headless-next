import { createHash, randomUUID } from "node:crypto";
import type { Brief, Item, Radar, Rule, Settings, Story } from "./modelo";
function requireValid(value: unknown): asserts value {
  if (!value) throw Error("invalid");
}
const validInt = (v: unknown, max: number) =>
  Number.isInteger(v) && Number(v) >= 0 && Number(v) <= max;
const flag = (v: unknown) => {
  requireValid(typeof v === "boolean");
  return v;
};
export function settings(x: Settings, slugs: string[]): Settings {
  requireValid(
    x &&
      validInt(x.hour, 23) &&
      x.rules &&
      Object.keys(x.rules).length === slugs.length
  );
  const rules: Record<string, Rule> = {};
  for (const slug of slugs) {
    const r = x.rules[slug];
    requireValid(r && validInt(r.minimum, 100) && slug !== "corpus");
    rules[slug] = {
      alert: flag(r.alert),
      pitch: flag(r.pitch),
      draft: flag(r.draft),
      minimum: r.minimum,
    };
  }
  return {
    enabled: flag(x.enabled),
    email: flag(x.email),
    urgent: flag(x.urgent),
    daily: flag(x.daily),
    hour: x.hour,
    cross: flag(x.cross),
    revisions: flag(x.revisions),
    pitch: flag(x.pitch),
    draft: flag(x.draft),
    learn: flag(x.learn),
    rules,
  };
}
function clean(v: string, max: number, min = 1) {
  requireValid(
    typeof v === "string" &&
      v.trim().length >= min &&
      v.length <= max &&
      !/[\x00-\x08\x0b-\x1f]/.test(v)
  );
  return v.trim();
}
function allowed(s: Settings, x: Story) {
  return (
    s.enabled &&
    Object.hasOwn(s.rules, x.slug) &&
    s.rules[x.slug].alert &&
    (!x.related.length ||
      (s.cross &&
        x.related.every(
          (k) => Object.hasOwn(s.rules, k) && s.rules[k].alert
        ))) &&
    (s.revisions || !["Revisão retroactiva", "Supressão"].includes(x.kind))
  );
}
function sources(values: string[]) {
  return values.map((v) => {
    const url = new URL(clean(v, 1500));
    requireValid(
      url.protocol === "https:" &&
        !url.username &&
        !url.password &&
        !url.port &&
        !url.hostname.endsWith(".local") &&
        url.hostname.includes(".") &&
        !/^\d+\.\d+/.test(url.hostname)
    );
    return url.href;
  });
}
// Civil dates avoid a one-hour drift at Lisbon daylight-saving transitions.
export function fresh(point: string, clock = new Date(), days: 7 | 14 = 14) {
  if (typeof point !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(point))
    return false;
  const stamp = Date.parse(point);
  if (
    !Number.isFinite(stamp) ||
    new Date(stamp).toISOString().slice(0, 10) !== point
  )
    return false;
  const age =
    Date.parse(
      clock.toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" })
    ) - stamp;
  return age >= 0 && age < days * 86400000;
}
export function eligible(r: Radar, x: Item, clock = new Date()) {
  const s = r.settings;
  return (
    x.assessment?.verdict !== "Sem matéria" &&
    !x.sent &&
    fresh(x.observed, clock, x.requested ? x.brief?.days : 14) &&
    allowed(s, x) &&
    s.email &&
    s.draft &&
    s.rules[x.slug].draft &&
    x.score >= s.rules[x.slug].minimum &&
    (s.daily || (s.urgent && x.score >= 90)) &&
    !["Publicado", "Arquivar", "Descartar"].includes(x.stage)
  );
}
export function choose(
  r: Radar,
  id: string,
  selected: boolean,
  clock = new Date(),
  brief: Brief = { days: 14, min: 4000, max: 6000 }
) {
  const x = r.items.find((i) => i.id === id);
  requireValid(x && !x.sent && !r.dispatch?.ids.includes(id));
  if (flag(selected)) {
    requireValid(eligible(r, x, clock) && !x.requested);
    requireValid(
      brief &&
        [7, 14].includes(brief.days) &&
        fresh(x.observed, clock, brief.days) &&
        validInt(brief.min, 30000) &&
        validInt(brief.max, 30000) &&
        brief.min > 0 &&
        brief.max >= brief.min
    );
    if (x.article && !fits(x.article, brief)) {
      delete x.article;
      delete x.lead;
      delete x.short;
      delete x.graphics;
      delete x.corroboration;
    }
    x.brief = { days: brief.days, min: brief.min, max: brief.max };
    x.requested = clock.toISOString();
  } else delete x.requested;
}
function fits(text: string, brief?: Brief) {
  const size = Array.from(text.trim()).length;
  return size >= (brief?.min ?? 4000) && size <= (brief?.max ?? 6000);
}
type Copy = Required<Pick<Story, "article" | "short" | "lead" | "graphics">> & {
  links: string[];
  corroboration: string;
  proof: number;
};
export function writeDraft(
  r: Radar,
  id: string,
  requested: string,
  d: Copy,
  clock = new Date()
) {
  const x = r.items.find((i) => i.id === id);
  requireValid(
    x &&
      requested &&
      x.requested === requested &&
      eligible(r, x, clock) &&
      !x.article
  );
  requireValid(
    validInt(d.proof, 20) && d.proof >= 16 && d.proof >= x.scores[3]
  );
  requireValid(Array.isArray(d.links) && d.links.length <= 8);
  const links = Array.from(new Set([...x.links, ...sources(d.links)]));
  requireValid(
    new Set(links.map((l) => new URL(l).hostname.replace(/^www\./, ""))).size >=
      2
  );
  const article = clean(d.article, 60000);
  const short = clean(d.short, 260, 200),
    lead = clean(d.lead, 520, 450);
  requireValid(
    !/[;“”«»]/.test(article + short + lead) && fits(article, x.brief)
  );
  const gain = d.proof - x.scores[3];
  Object.assign(x, {
    article,
    short,
    lead,
    links,
    graphics: clean(d.graphics, 800, 10),
    corroboration: clean(d.corroboration, 1500, 35),
    score: Math.min(100, x.score + gain),
  });
  x.scores[3] = d.proof;
}
function ready(r: Radar, x: Item, clock: Date) {
  return (
    eligible(r, x, clock) &&
    !!x.requested &&
    !!x.corroboration &&
    !!x.article &&
    fits(x.article, x.brief) &&
    x.scores[3] >= 16
  );
}
export function confirm(r: Radar, id: string, clock = new Date()) {
  const d = r.dispatch;
  return (
    !!d &&
    d.id === id &&
    d.ids.length > 0 &&
    d.ids.every((k) =>
      r.items.some(
        (x) =>
          x.id === k &&
          ready(r, x, clock) &&
          (d.daily ? r.settings.daily : r.settings.urgent && x.score >= 90)
      )
    )
  );
}
export function admit(
  r: Radar,
  x: Story,
  kinds: readonly string[],
  now = new Date().toISOString()
) {
  const s = r.settings;
  requireValid(
    Array.isArray(x.related) &&
      x.related.length <= 4 &&
      kinds.includes(x.kind) &&
      x.slug !== "corpus"
  );
  if (!allowed(s, x)) return "disabled";
  const rule = s.rules[x.slug];
  requireValid(
    Array.isArray(x.scores) &&
      x.scores.length === 5 &&
      x.scores.every((v) => validInt(v, 20)) &&
      x.scores[3] >= 10
  );
  requireValid(
    Array.isArray(x.links) && x.links.length > 0 && x.links.length <= 8
  );
  const links = sources(x.links);
  if (!fresh(x.observed, new Date(now))) return "expired";
  requireValid(
    !x.article && (!x.basis || ["comparison", "edition"].includes(x.basis))
  );
  const key = clean(x.key, 150);
  requireValid(/^[a-z0-9._-]+$/.test(key));
  const period = clean(x.period, 55);
  const id = createHash("sha256")
    .update([x.slug, key, period, x.observed].join("|"))
    .digest("hex");
  if (r.seen.includes(id)) return "duplicate";
  const votes = r.items
    .filter((i) => i.kind === x.kind && i.slug === x.slug && i.reviewed)
    .slice(0, 20);
  const adjustment = s.learn
    ? Math.max(
        -5,
        Math.min(
          5,
          votes.reduce(
            (n, i) =>
              n +
              (i.stage === "Descartar"
                ? -1
                : ["Investigar", "Em curso", "Publicado"].includes(i.stage)
                  ? 1
                  : 0),
            0
          )
        )
      )
    : 0;
  const score = Math.max(
    0,
    Math.min(100, x.scores.reduce((a, b) => a + b, 0) + adjustment)
  );
  if (score < rule.minimum) return "below";
  const item: Item = {
    id,
    slug: x.slug,
    related: x.related,
    key,
    kind: x.kind,
    headline: clean(x.headline, 180, 8),
    facts: clean(x.facts, 2500, 30),
    context: clean(x.context, 2000, 15),
    limits: clean(x.limits, 1600, 12),
    next: s.pitch && rule.pitch ? clean(x.next, 2000, 10) : "",
    links,
    period,
    observed: x.observed,
    basis: x.basis,
    edition: clean(x.edition, 130),
    scores: x.scores,
    score,
    adjustment,
    stage: "Nova",
    at: now,
  };
  requireValid(!item.headline.includes("\n"));
  if (r.items.length >= 120) {
    const i = r.items.findLastIndex(
      (i) =>
        (!fresh(i.observed, new Date(now)) ||
          ["Arquivar", "Descartar", "Publicado"].includes(i.stage)) &&
        !r.dispatch?.ids.includes(i.id)
    );
    if (i < 0) throw Error("full");
    r.items.splice(i, 1);
  }
  r.items.unshift(item);
  r.seen = [id, ...r.seen].slice(0, 3000);
  return id;
}
export function reserve(r: Radar, clock = new Date()) {
  const s = r.settings;
  if (!s.enabled || !s.email || r.dispatch) return null;
  const date = clock.toLocaleDateString("sv-SE", { timeZone: "Europe/Lisbon" });
  const hour = Number(
    clock.toLocaleTimeString("pt-PT", {
      timeZone: "Europe/Lisbon",
      hour: "2-digit",
      hourCycle: "h23",
    })
  );
  const daily = s.daily && hour >= s.hour && r.digest !== date;
  const items = r.items
    .filter((x) => ready(r, x, clock) && (daily || (s.urgent && x.score >= 90)))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  if (!items.length) return null;
  const dispatch = {
    id: randomUUID(),
    at: clock.toISOString(),
    ids: items.map((x) => x.id),
    daily,
  };
  r.dispatch = dispatch;
  const texts = items.map((x) => {
    const rule = s.rules[x.slug];
    const lines = [
      x.headline,
      x.score + "/100 · " + x.kind + " · " + x.period,
      (x.basis === "edition"
        ? "Edição actualizada · "
        : x.basis === "comparison"
          ? "Alteração observada desde · "
          : "Último dado · ") + x.observed,
      x.facts,
      "Cruzamento de fontes",
      x.corroboration!,
      "Interesse jornalístico",
      x.context,
      "Limites da prova",
      x.limits,
    ];
    if (s.pitch && rule.pitch && x.next)
      lines.push("Diligências e contraditório", x.next);
    lines.push("Fontes", ...x.links);
    if (s.draft && rule.draft && x.article)
      lines.push(
        "Minuta para revisão editorial",
        x.short!,
        x.lead!,
        x.article,
        "Extensão do texto · " +
          Array.from(x.article).length +
          " caracteres com espaços",
        "Sugestão gráfica",
        x.graphics!
      );
    return lines.join("\n\n");
  });
  return {
    id: dispatch.id,
    subject:
      "DATAPOLIS | " +
      (daily ? "Minutas seleccionadas" : "Texto prioritário") +
      " | " +
      items[0].headline,
    body:
      texts.join("\n\n—————\n\n") +
      "\n\nRadar privado · https://paginaum.pt/admin/datapolis/radar\nReferência " +
      dispatch.id,
  };
}
export function delivered(r: Radar, id: string, message: string) {
  const d = r.dispatch;
  requireValid(d && id === d.id && /^[a-zA-Z0-9_-]{1,120}$/.test(message));
  for (const item of r.items)
    if (d.ids.includes(item.id)) {
      item.sent = new Date().toISOString();
      item.delivery = message;
    }
  if (d.daily)
    r.digest = new Date(d.at).toLocaleDateString("sv-SE", {
      timeZone: "Europe/Lisbon",
    });
  delete r.dispatch;
}

export function assess(
  r: Radar,
  id: string,
  at: string,
  a: Omit<NonNullable<Item["assessment"]>, "at">,
  clock = new Date()
) {
  const x = r.items.find((i) => i.id === id);
  requireValid(
    x &&
      r.scan?.at === at &&
      !r.scan.reviewed &&
      r.settings.enabled &&
      r.settings.rules[x.slug]?.alert &&
      fresh(x.observed, clock, r.scan.days) &&
      !x.sent &&
      !r.dispatch?.ids.includes(id)
  );
  requireValid(
    a &&
      ["Investigar", "Confirmar", "Sem matéria"].includes(a.verdict) &&
      Array.isArray(a.links) &&
      a.links.length > 0 &&
      a.links.length <= 5
  );
  const links = sources(a.links);
  if (a.verdict === "Investigar")
    requireValid(
      new Set(links.map((l) => new URL(l).hostname.replace(/^www\./, "")))
        .size >= 2
    );
  x.assessment = {
    verdict: a.verdict,
    reason: clean(a.reason, 1400, 30),
    check: clean(a.check, 900, 15),
    links,
    at: clock.toISOString(),
  };
}
export function completeReview(
  r: Radar,
  at: string,
  report: Record<string, string>,
  clock = new Date()
) {
  requireValid(
    r.scan &&
      r.scan.at === at &&
      !r.scan.reviewed &&
      report &&
      r.settings.enabled
  );
  const coverage: Record<string, string> = {};
  for (const [k, rule] of Object.entries(r.settings.rules))
    if (rule.alert) coverage[k] = clean(report[k], 600, 12);
  r.scan.report = coverage;
  r.scan.reviewed = clock.toISOString();
}
