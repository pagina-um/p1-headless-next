import { tradicional } from "@/projectos/ortografia/grafia";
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

const tidy = (s: string) => tradicional(s).replace(/\s+/g, " ").trim();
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
      if (slug === "atlas-da-mortalidade") {
        type Watch = {
          group: string;
          label: string;
          url: string;
          rows: [string, [number, number, number, number, boolean] | null][];
        };
        const checks = (entries as Watch[]).map((x) => {
          const valid = x.rows.filter(
            ([d, v]) =>
              recent(d) &&
              v &&
              Number.isFinite(v[0]) &&
              Number.isFinite(v[1]) &&
              typeof v[4] === "boolean"
          );
          return {
            ...x,
            valid,
            flags: valid.filter(([, v]) => v?.[4] === true),
          };
        });
        const national = checks.find((x) => x.group === "national");
        for (const group of ["national", "region", "age"]) {
          const signals = checks
            .filter((x) => x.group === group && x.flags.length)
            .sort((a, b) => b.flags.length - a.flags.length);
          if (!signals.length) continue;
          const primary = signals[0];
          const [date, values] = primary.flags.at(-1)!;
          const summary = signals
            .map(
              (x) =>
                x.label +
                " (" +
                x.flags.length +
                " em " +
                x.valid.length +
                " dias)"
            )
            .join(", ");
          const contrast =
            national?.valid.length && group !== "national"
              ? " No conjunto do país, a fonte assinalou " +
                national.flags.length +
                " em " +
                national.valid.length +
                " dias com dados."
              : "";
          suggest(
            "evm-" + group + "-" + days + "-" + date + "-" + values![0],
            date,
            "Variação anormal",
            group === "national"
              ? "Mortalidade · sinal de excesso em " +
                  primary.flags.length +
                  " dia(s) em Portugal"
              : "Mortalidade · verificar sinais por " +
                  (group === "region" ? "região" : "idade") +
                  " em " +
                  primary.label,
            "Dias com sinal de excesso na vigilância oficial · " +
              summary +
              ". Em " +
              date +
              ", " +
              primary.label +
              " registou " +
              values![0] +
              " óbitos, para uma estimativa de " +
              values![1].toLocaleString("pt-PT") +
              "." +
              contrast,
            "O sinal persiste depois de completados os registos? Que diferença existe face às mesmas semanas dos anos anteriores?",
            "Dados provisórios. Conferir os limiares e a cobertura geográfica. Os grupos etários sobrepõem-se. O sinal não identifica uma causa.",
            "Conferir a classificação e os valores esperados na tabela original, comparar com o SICO e pedir esclarecimentos à DGS.",
            [20, group === "national" ? 20 : 16, 17, 12, 19],
            primary.url
          );
        }
      }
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
              /incumprimento|contra.ordena|coima|sanção|condena|pluralismo|isenção|transparência|publicidade|independência/i.test(
                x.sentido.join(" ") + " " + x.titulo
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
              /contrat|despesa|auditoria|subven|remunera|financi|concurso|saúde|polícia|inquérito|disciplinar|ambiente|imigra|segredo|ministério|autarqui|hospital|gabinete/i.test(
                [x[5], x[6]].join(" ")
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
            "O parecer não prova que os documentos tenham sido entregues ou que existam irregularidades.",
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
          "governantes-e-as-suas-redes",
          "fora-de-ordem",
          "empresas-em-rede",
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
      for (const x of events.slice(0, 15)) {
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
        .filter((c) => recent(c.published) && Number(c.amount) > 0)
        .sort((a, b) => Number(b.amount) - Number(a.amount));
      const total = dated.reduce((n, x) => n + Number(x.amount), 0);
      const suppliers = new Map<string, typeof dated>();
      for (const c of dated)
        if (c.supplier && /ajuste directo|ajuste direto/i.test(c.procedure)) {
          const k = c.supplier
            .toLocaleLowerCase("pt")
            .replace(/[^a-z0-9À-ÿ]/g, "");
          if (k.length < 4) continue;
          if (!suppliers.has(k)) suppliers.set(k, []);
          suppliers.get(k)!.push(c);
        }
      for (const group of Array.from(suppliers.values())) {
        if (group.length < 2) continue;
        group.sort((a, b) => b.published!.localeCompare(a.published!));
        const c = group[0];
        const sum = group.reduce((n, x) => n + Number(x.amount), 0);
        if (sum < 1500000 && group.length < 3) continue;
        suggest(
          "ajustes-" +
            group
              .map((x) => x.id)
              .sort()
              .join("-"),
          c.published!,
          "Concentração",
          c.supplier + " · " + group.length + " ajustes directos",
          "Os ajustes publicados no período totalizam " +
            (sum / 100).toLocaleString("pt-PT", {
              style: "currency",
              currency: "EUR",
            }) +
            ". " +
            group
              .map(
                (x) =>
                  x.buyer +
                  " · BASE " +
                  x.id +
                  " · " +
                  x.published +
                  " · " +
                  (Number(x.amount) / 100).toLocaleString("pt-PT") +
                  " € · " +
                  x.subject
              )
              .join(". "),
          "Quem contratou o fornecedor, para que serviços e com que concorrência nos anos anteriores?",
          "A repetição de um nome não demonstra fraccionamento. Confirmar o NIF, a autonomia das prestações e as datas.",
          "Conferir cada ficha no BASE e pedir as consultas ao mercado, os cadernos de encargos e as facturas.",
          [19, 17, 17, 15, 19],
          c.baseUrl
        );
      }
      let featured = 0;
      for (const c of dated) {
        const unusual =
          /bolos?.rei|cabaz|publicidade|consultoria|comunicaç|prémio|brinde|oferta/i.test(
            c.subject
          ) && Number(c.amount) >= 1000000;
        const lag = c.signed
          ? (Date.parse(c.published!) - Date.parse(c.signed)) / 86400000
          : 0;
        if (
          featured >= 9 ||
          (!unusual && lag < 30 && featured >= 4) ||
          (!unusual && lag >= 30 && Number(c.amount) < 1000000)
        )
          continue;
        const share = Math.round((Number(c.amount) * 100) / total);
        if (
          !unusual &&
          lag < 30 &&
          Number(c.amount) < 5000000 &&
          (dated.length < 3 || share < 20)
        )
          continue;
        featured++;
        const price = (Number(c.amount) / 100).toLocaleString("pt-PT", {
          style: "currency",
          currency: "EUR",
        });
        suggest(
          c.id,
          c.published!,
          "Despesa pública",
          c.buyer + " · " + price + " · " + c.subject,
          "Publicação no BASE em " +
            c.published +
            (c.signed ? " · assinatura em " + c.signed : "") +
            ". " +
            c.subject +
            ". Entidade adjudicatária · " +
            c.supplier +
            ". Procedimento · " +
            c.procedure +
            ". Preço contratual · " +
            price +
            ".",
          lag >= 30
            ? "Decorreram " +
                lag +
                " dias entre assinatura e publicação. Quando começou a execução e quando foi feito o primeiro pagamento?"
            : unusual
              ? "Quanto custou cada unidade e como se compara com compras semelhantes de outras autarquias?"
              : "Como se compara o preço com contratos semelhantes dos anos anteriores?",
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
