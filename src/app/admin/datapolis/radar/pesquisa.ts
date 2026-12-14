import { inspect } from "./fontes";
import { analyse } from "./analise";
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
    if (publicData[slug]?.length) {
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
      if (
        [
          "atlas-do-futebol",
          "atlas-associacoes-ambiente",
          "cinema-portugues-em-contas",
          "sad-em-contas",
        ].includes(slug)
      ) {
        type News = {
          date: string;
          title: string;
          url?: string;
          detail?: string;
          margin?: number;
          goals?: number;
        };
        const events = (entries as News[])
          .filter(
            (x) =>
              recent(x.date) &&
              typeof x.title === "string" &&
              x.title.length >= 4
          )
          .filter((x) =>
            slug === "atlas-do-futebol"
              ? (x.margin ?? 0) >= 3 || (x.goals ?? 0) >= 6
              : slug === "atlas-associacoes-ambiente"
                ? /polui|tribunal|denúncia|financi|alerta|licen|destrui|ameaça|queixa|incêndio|contamina|minera/i.test(
                    x.title
                  )
                : true
          )
          .sort((a, b) => b.date.localeCompare(a.date));
        for (const x of events.slice(0, 3)) {
          const cinema = slug === "cinema-portugues-em-contas";
          suggest(
            x.title,
            x.date,
            "Outro",
            (cinema ? "Estreia · " : "") + x.title,
            "Registo de " +
              x.date +
              " · " +
              x.title +
              ". " +
              (x.detail ??
                "Fonte publicada no projecto " + project.title + "."),
            cinema
              ? "Que apoios públicos recebeu o filme e qual foi a sua distribuição?"
              : slug === "atlas-do-futebol"
                ? "Que lugar ocupa este resultado no histórico dos confrontos?"
                : "Que informação nova contém este registo e o que mostram os antecedentes?",
            "Confirmar os factos na fonte primária e distinguir denúncias de conclusões comprovadas.",
            "Reunir os documentos originais, séries comparáveis e o contraditório dos intervenientes.",
            [16, 14, 17, 13, 16],
            x.url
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
    if (!state.history.length) gaps.push(slug);
  }
  return { stories, gaps };
}
export async function scan(r: Radar, days: 7 | 14) {
  if (!r.settings.enabled || ![7, 14].includes(days)) throw Error("invalid");
  const slugs = Object.keys(catalog).filter((k) => r.settings.rules[k]?.alert);
  if (!slugs.length) throw Error("invalid");
  const rows = await new Store(catalog)
    .read(slugs)
    .catch(() => slugs.map((slug) => ({ slug, state: { history: [] } })));
  const now = new Date();
  const queue = rows.slice();
  const gaps: string[] = [];
  const details: NonNullable<NonNullable<Radar["scan"]>["details"]> = {};
  const stories: Story[] = [];
  const deadline = AbortSignal.timeout(42000);
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length) {
        const row = queue.shift()!;
        const { slug, state } = row;
        try {
          const feed = await inspect(
            slug,
            now,
            AbortSignal.any([deadline, AbortSignal.timeout(30000)])
          );
          const events = discover([row], days, now, {
            [slug]: feed.events,
          }).stories;
          const result = analyse(r, slug, feed, state, days, now);
          const found = [...events, ...result.stories];
          stories.push(...found);
          details[slug] = {
            scope: feed.scope,
            series: feed.series.length,
            dated: result.dated,
            signals: found.length,
            added: 0,
          };
          if (feed.partial) gaps.push(slug);
        } catch {
          gaps.push(slug);
        }
      }
    })
  );
  let added = 0;
  stories.sort((a, b) => a.slug.localeCompare(b.slug));
  for (const story of stories) {
    try {
      if (admit(r, story, types, now.toISOString()).length === 64) {
        added++;
        details[story.slug].added++;
      }
    } catch (e) {
      if (!(e instanceof Error) || !["invalid", "full"].includes(e.message))
        throw e;
      if (!gaps.includes(story.slug)) gaps.push(story.slug);
    }
  }
  r.scan = {
    at: now.toISOString(),
    days,
    checked: slugs.length,
    gaps,
    added,
    details,
  };
}
