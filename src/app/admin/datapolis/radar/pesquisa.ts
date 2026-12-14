import { createHash } from "node:crypto";
import { PROJECTOS, projectoHref } from "@/projectos/registry";
import { records as cases } from "@/app/projecto/casos-de-politica/_lib/data";
import { records as contracts } from "@/app/projectos/natal-em-contas/archive";
import { catalog } from "../catalogo";
import { Store, type State } from "../estado";
import { admit, fresh } from "./motor";
import { types, type Story, type Radar } from "./modelo";

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
export function discover(
  rows: { slug: string; state: State }[],
  days: 7 | 14,
  clock = new Date(),
  publicData: Record<string, unknown[]> = {}
) {
  const gaps: string[] = [],
    stories: Story[] = [];
  const recent = (s?: string | null) => !!s && fresh(s, clock, days);
  for (const { slug, state } of rows) {
    const project = PROJECTOS.find((p) => p.slug === slug);
    if (!project) continue;
    const link = new URL(projectoHref(project), "https://paginaum.pt").href;
    const suggest = function (
      id: string,
      observed: string,
      kind: Story["kind"],
      headline: string,
      facts: string,
      context: string,
      limits: string,
      next: string,
      scores: number[],
      url?: string | null
    ) {
      const links = [link];
      if (
        url?.startsWith("https://") &&
        url.length <= 1500 &&
        !links.includes(url)
      )
        links.push(url);
      stories.push({
        key:
          "manual-" +
          createHash("sha256").update(id).digest("hex").slice(0, 24),
        slug,
        observed,
        edition: id.slice(0, 130),
        period: observed,
        kind,
        headline: tidy(headline).slice(0, 178),
        facts: tidy(facts).slice(0, 2400),
        context,
        limits,
        next,
        scores,
        links,
        related: [],
      });
    };
    if (publicData[slug]) {
      const entries = publicData[slug];
      if (slug === "deliberacoes-erc") {
        const decisions = entries as {
          id: string;
          data: string;
          titulo: string;
          ref: string;
          sentido: string[];
        }[];
        for (const x of decisions
          .filter(
            (x) =>
              recent(x.data) &&
              Array.isArray(x.sentido) &&
              /incumprimento|contra.ordena|coima|sanção|condena/i.test(
                x.sentido.join(" ")
              )
          )
          .slice(0, 5)) {
          suggest(
            x.id,
            x.data,
            "Decisão administrativa",
            x.ref + " · " + x.titulo,
            x.titulo +
              ". Sentido registado na base da ERC · " +
              x.sentido.join(", "),
            "Que disposições invoca a ERC e como decidiu em processos semelhantes?",
            "A abertura de um processo não corresponde a uma condenação. Confirmar o dispositivo da deliberação.",
            "Confrontar o documento integral com decisões sobre a mesma matéria e ouvir os visados.",
            [18, 14, 16, 14, 17]
          );
        }
      }
      if (slug === "pareceres-cada") {
        const opinions = entries as [
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
          string,
        ][];
        for (const x of opinions
          .filter(
            (x) =>
              recent(x[1]) &&
              /favorável/i.test(x[8]) &&
              !/desfavorável/i.test(x[8]) &&
              /contrat|despesa|auditoria|subven|remunera|financi|concurso|saúde/i.test(
                x[6]
              )
          )
          .slice(0, 5)) {
          suggest(
            x[2],
            x[1],
            "Decisão administrativa",
            "Acesso a documentos · " + x[5],
            "Parecer " + x[2] + " · " + x[8] + ". " + x[6],
            "Que informação foi pedida e que documentos foram entregues depois do parecer?",
            "Um parecer favorável não prova uma recusa posterior nem a existência de irregularidades.",
            "Conferir o parecer e apurar se a entidade facultou os documentos.",
            [17, 13, 16, 14, 18]
          );
        }
      }
      if (slug === "caderno-parlamentar") {
        const acts = entries as { id: number; date: string; type: string }[];
        const questions = acts.filter(
          (x) => x.type === "Pergunta" && recent(x.date)
        );
        const counts = new Map<string, number>();
        for (const x of questions)
          counts.set(x.date, (counts.get(x.date) ?? 0) + 1);
        const peak = Array.from(counts.entries()).sort(
          (a, b) => b[1] - a[1]
        )[0];
        if (peak && peak[1] >= 10 && peak[1] * 3 >= questions.length) {
          const [date, n] = peak;
          suggest(
            "perguntas-" + date + "-" + n,
            date,
            "Concentração",
            n + " perguntas parlamentares registadas no mesmo dia",
            "O Caderno Parlamentar regista " +
              n +
              " perguntas em " +
              date +
              ". A contagem considera cada iniciativa uma vez, independentemente do número de subscritores.",
            "Que assuntos e grupos parlamentares explicam a concentração de perguntas?",
            "O dia de registo pode reflectir o tratamento em lote dos documentos. A contagem não avalia a qualidade da actividade parlamentar.",
            "Comparar com dias de sessão equivalentes e verificar os textos, destinatários e respostas.",
            [15, 16, 15, 14, 16]
          );
        }
      }
      continue;
    }
    if (slug === "casos-de-politica") {
      const events = cases
        .filter((x) => x.datePrecision === "day" && recent(x.date))
        .sort((a, b) => b.date!.localeCompare(a.date!));
      for (const x of events.slice(0, 8)) {
        suggest(
          x.id,
          x.date!,
          "Outro",
          x.title + " · " + x.dateKind,
          x.status + ". " + x.summary,
          "Que efeito tem este acto no processo e que decisões podem ainda ser impugnadas?",
          "A fase processual não permite presumir a culpa dos intervenientes. Confirmar o teor e a data do acto.",
          "Obter a decisão integral e confirmar o estado dos recursos junto das partes.",
          [18, 12, 17, 14, 17],
          x.source?.href
        );
      }
      continue;
    }
    if (slug === "natal-em-contas") {
      const dated = contracts
        .filter((c) => recent(c.signed) && Number(c.amount) > 0)
        .sort((a, b) => Number(b.amount) - Number(a.amount));
      const total = dated.reduce((n, x) => n + Number(x.amount), 0);
      for (const c of dated.slice(0, 3)) {
        const share = Math.round((Number(c.amount) * 100) / total);
        if (Number(c.amount) < 5000000 && (dated.length < 3 || share < 20))
          continue;
        const price = (Number(c.amount) / 100).toLocaleString("pt-PT", {
          style: "currency",
          currency: "EUR",
        });
        suggest(
          c.id,
          c.signed!,
          "Despesa pública",
          c.buyer + " · contrato de " + price,
          c.subject +
            ". Entidade adjudicatária · " +
            c.supplier +
            ". Procedimento · " +
            c.procedure +
            ". Preço contratual · " +
            price +
            ".",
          "Como se compara o preço com contratos semelhantes dos anos anteriores?",
          "O preço global pode abranger várias iniciativas. Não equivale à despesa exclusiva de Natal nem ao montante pago.",
          "Conferir as peças, a execução e outras adjudicações ao mesmo fornecedor.",
          [17, Number(c.amount) >= 10000000 ? 19 : 15, 15, 14, 17],
          c.baseUrl
        );
      }
      continue;
    }
    const current = state.history.find(
      (x) =>
        x.proof &&
        x.proof === state.check?.hash &&
        ["published", "unchanged"].includes(x.outcome)
    );
    if (!current?.digest || state.check?.error || !current.sourceDate) {
      gaps.push(slug);
      continue;
    }
    const published = state.history.find(
      (x) => x.outcome === "published" && x.digest === current.digest
    );
    if (
      !published?.records ||
      !recent(current.sourceDate) ||
      !recent(published.at.slice(0, 10))
    )
      continue;
    const previous = state.history
      .slice(state.history.indexOf(published) + 1)
      .find(
        (x) =>
          x.digest &&
          x.digest !== current.digest &&
          x.records &&
          ["published", "unchanged"].includes(x.outcome)
      );
    if (!previous?.records) continue;
    const delta = published.records - previous.records;
    const pct = (Math.abs(delta) * 100) / previous.records;
    if (Math.abs(delta) < 5 || (pct < 5 && Math.abs(delta) < 100)) continue;
    const trend = delta > 0 ? "mais" : "menos";
    suggest(
      current.digest,
      current.sourceDate,
      delta < 0 ? "Supressão" : "Variação anormal",
      project.title +
        " · " +
        trend +
        " " +
        Math.abs(delta).toLocaleString("pt-PT") +
        " registos",
      "A base passou de " +
        previous.records.toLocaleString("pt-PT") +
        " para " +
        published.records.toLocaleString("pt-PT") +
        " registos. A variação do inventário foi de " +
        pct.toLocaleString("pt-PT", { maximumFractionDigits: 2 }) +
        "% em valor absoluto.",
      "Que registos entraram ou saíram? A variação corresponde a factos novos ou a uma revisão do arquivo?",
      "Pista técnica. A contagem da base não mede a evolução do fenómeno. A data da fonte e a data de cada ocorrência precisam de confirmação.",
      "Comparar as duas edições, datar as ocorrências e excluir alterações de cobertura e duplicados.",
      [15, pct >= 20 ? 20 : 16, 15, 13, 16]
    );
  }
  return { stories, gaps };
}
export async function scan(r: Radar, days: 7 | 14) {
  if (!r.settings.enabled || ![7, 14].includes(days)) throw Error("invalid");
  const slugs = Object.keys(catalog).filter((k) => r.settings.rules[k]?.alert);
  if (!slugs.length) throw Error("invalid");
  const rows = await new Store(catalog).read(slugs);
  const now = new Date();
  const publicData: Record<string, unknown[]> = {};
  const failed: string[] = [];
  await Promise.all(
    ["caderno-parlamentar", "deliberacoes-erc", "pareceres-cada"]
      .filter((k) => slugs.includes(k))
      .map(async (slug) => {
        const url = new URL(catalog[slug].probe);
        if (slug === "caderno-parlamentar")
          url.pathname = "/data/idp/actos-questions.json";
        try {
          const response = await fetch(url, {
            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(7000),
          });
          if (!response.ok) throw Error("unavailable");
          const list = await response.json();
          if (!Array.isArray(list) || !list.length) throw Error("unavailable");
          publicData[slug] = list;
        } catch {
          failed.push(slug);
        }
      })
  );
  const { stories, gaps } = discover(rows, days, now, publicData);
  for (const k of failed) if (!gaps.includes(k)) gaps.push(k);
  let added = 0;
  for (const story of stories) {
    try {
      if (admit(r, story, types, now.toISOString()).length === 64) added++;
    } catch (e) {
      if (!(e instanceof Error) || e.message !== "invalid") throw e;
      if (!gaps.includes(story.slug)) gaps.push(story.slug);
    }
  }
  r.scan = { at: now.toISOString(), days, checked: slugs.length, gaps, added };
}
