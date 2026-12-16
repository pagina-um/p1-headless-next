import { portion } from "./modelo";
import type { Cell, Column, Entry, Plan } from "./modelo";
type Reader = <T>(slug: string, path: string, timeout?: number) => Promise<T>;
type Data = { rows: Cell[][]; source: string; note: string };
type Adapter = { entry: Entry; read: (p: Plan) => Promise<Data> };
type Book = {
  orgs: Organisation[];
  press: {
    title: string;
    date: string;
    outlet: string;
    url: string;
    orgs: string[];
  }[];
};
type Organisation = {
  id: string;
  name: string;
  short: string;
  scope: string;
  status: string;
  city: string;
  district: string;
  website: string;
  board?: { role: string; name: string; term: string; url: string }[];
  fin?: {
    year: number;
    label: string;
    value: string;
    source: string;
    url: string;
    details?: {
      montante: string;
      data: string;
      pagina: string;
      concedente: string;
      finalidade: string;
      url: string;
    }[];
  }[];
  reportIndex?: {
    year: number;
    actualYear?: number;
    url: string;
    title: string;
    status: string;
    issue?: string;
  }[];
  extraDocs?: { year: number; url: string; title: string }[];
  tables?: Record<string, { rows: { cells: string[]; url: string }[] }>;
};
const text = (name: string): Column => [name, "text", ""];
const date = (name = "Ano"): Column => [name, "date", ""];
const link: Column = ["Fonte", "link", ""];
const safe = (s?: string) => (s?.startsWith("https://") ? s : null);
const label = (v: unknown): string | null =>
  v == null
    ? null
    : Array.isArray(v)
      ? v.map(label).filter(Boolean).join(" · ")
      : String(v);
const forum = "atlas-associacoes-ambiente";
const file = "/data.json";
const endnote =
  "A ausência de informação não demonstra a inexistência de documentos ou de actividade.";
export function documents(read: Reader, origin: (slug: string) => string) {
  const out: Adapter[] = [];
  function add(
    project: string,
    id: string,
    title: string,
    columns: Column[],
    load: (p: Plan) => Promise<Data>
  ) {
    out.push({
      entry: {
        project,
        id,
        title,
        columns,
        kind: "table",
        live: "federado",
        allowed: ["listar", "contar"],
      },
      read: async (p) => {
        const d = await load(p);
        if (
          d.rows.some(
            (r) =>
              r.length !== columns.length ||
              r.some(
                (v, i) =>
                  v !== null &&
                  (columns[i][1] === "number"
                    ? !Number.isFinite(v)
                    : typeof v !== "string")
              )
          )
        )
          throw Error("Invalid public archive " + id);
        return d;
      },
    });
  }
  function organisation(
    id: string,
    title: string,
    fields: Column[],
    get: (o: Organisation) => Cell[][]
  ) {
    add(
      forum,
      id,
      title,
      [text("Associação"), text("Sigla"), ...fields],
      async () => {
        const b = await read<Book>(forum, file);
        return {
          rows: b.orgs.flatMap((o) =>
            get(o).map((row) =>
              [o.name, o.short || null, ...row].map((t) => t ?? null)
            )
          ),
          source: origin(forum) + file,
          note: endnote,
        };
      }
    );
  }
  organisation(
    "associacoes",
    "Directório das associações de ambiente",
    ["NIPC", "Âmbito", "Estado", "Concelho", "Distrito"]
      .map(text)
      .concat([link]),
    (o) => [
      [String(o.id), o.scope, o.status, o.city, o.district, safe(o.website)],
    ]
  );
  organisation(
    "dirigentes",
    "Órgãos sociais das associações de ambiente",
    [text("Nome"), text("Cargo"), text("Mandato"), link],
    (o) => (o.board ?? []).map((t) => [t.name, t.role, t.term, safe(t.url)])
  );
  organisation(
    "apoios",
    "Rubricas financeiras e apoios das associações de ambiente",
    [date(), text("Rubrica"), text("Valor publicado"), text("Origem"), link],
    (o) =>
      (o.fin ?? []).map((t) => [
        label(t.year),
        t.label,
        label(t.value),
        t.source,
        safe(t.url),
      ])
  );
  organisation(
    "subvencoes",
    "Subvenções e benefícios públicos das associações de ambiente",
    [
      date(),
      text("Entidade concedente"),
      ["Montante", "number", "€"],
      text("Finalidade"),
      text("Data"),
      text("Página"),
      link,
    ],
    (o) =>
      (o.fin ?? []).flatMap((t) =>
        (t.details ?? []).map((d) => [
          label(t.year),
          d.concedente,
          d.montante == null || String(d.montante).trim() === ""
            ? null
            : Number(d.montante),
          d.finalidade,
          label(d.data),
          label(d.pagina),
          safe(d.url),
        ])
      )
  );
  organisation(
    "relatorios",
    "Relatórios e contas das associações de ambiente",
    [
      date("Exercício indicado"),
      text("Título"),
      text("Estado"),
      text("Outro exercício identificado"),
      text("Reserva"),
      link,
    ],
    (o) =>
      (o.reportIndex ?? []).map((t) => [
        label(t.year),
        t.title,
        t.status,
        label(t.actualYear),
        t.issue ?? null,
        safe(t.url),
      ])
  );
  organisation(
    "anexos",
    "Documentos complementares das associações de ambiente",
    [date(), text("Título"), link],
    (o) => (o.extraDocs ?? []).map((t) => [label(t.year), t.title, safe(t.url)])
  );
  for (const [key, title, cols] of [
    [
      "socios",
      "Sócios e quotas das associações de ambiente",
      [date(), text("Sócios"), text("Quota (€)")],
    ],
    [
      "orgaos",
      "Presidentes e assembleias gerais",
      [text("Presidente"), text("Mandato"), date("Data da assembleia")],
    ],
    [
      "eventos",
      "Actos das associações de ambiente",
      [text("Tipo"), text("Descrição"), date("Data do acto")],
    ],
    [
      "atividades",
      "Actividades das associações de ambiente",
      [text("Actividade")],
    ],
    [
      "documentos",
      "Documentos depositados na APA",
      [
        date(),
        text("Tipo de documento"),
        text("Ficheiro"),
        text("Data de inscrição"),
        link,
      ],
    ],
  ] as [string, string, Column[]][])
    organisation("apa-" + key, title, cols, (o) =>
      (o.tables?.[key]?.rows ?? []).map((r) =>
        key === "documentos" ? [...r.cells.slice(0, 4), safe(r.url)] : r.cells
      )
    );
  add(
    forum,
    "imprensa",
    "Associações de ambiente na imprensa",
    [
      text("Título"),
      date("Data"),
      text("Órgão"),
      text("Associações"),
      text("Siglas"),
      link,
    ],
    async () => {
      const b = await read<Book>(forum, file);
      const byId = new Map(b.orgs.map((o) => [String(o.id), o]));
      return {
        rows: b.press.map((t) => [
          t.title,
          t.date || null,
          t.outlet || null,
          t.orgs.map((k) => byId.get(String(k))?.name ?? k).join(" · "),
          t.orgs.map((k) => byId.get(String(k))?.short ?? k).join(" · "),
          safe(t.url),
        ]),
        source: origin(forum) + file,
        note: "Uma linha por peça. Uma notícia pode referir várias associações.",
      };
    }
  );
  const heritage = "patrimonio-publico-doado";
  add(
    heritage,
    "documentos-doacao",
    "Documentação das cedências de património público",
    [
      text("Beneficiário"),
      date(),
      text("Entidade cedente"),
      text("Fim"),
      text("Fundamento legal"),
      text("Data declarada"),
      ["Valor", "number", "€"],
      text("Página"),
      text("Linha"),
      text("Referência"),
    ],
    async () => {
      const path = "/data/arquivo.json",
        b = await read<{ records: Record<string, Cell>[] }>(heritage, path);
      return {
        rows: b.records.map((r) => [
          label(r.recipient),
          label(r.year),
          label(r.donor),
          label(r.purpose),
          label(r.legal),
          label(r.date),
          typeof r.cents === "number" ? r.cents / 100 : null,
          label(r.page),
          label(r.row),
          label(r.id),
        ]),
        source: origin(heritage) + path,
        note: "A referência, a página e a linha remetem para a listagem de origem. Valores em falta não equivalem a zero.",
      };
    }
  );
  for (const cada of [true, false]) {
    const slug = cada ? "pareceres-cada" : "deliberacoes-erc";
    const path = cada ? "/indice.json" : "/dados/indice.json";
    const columns = cada
      ? [
          text("Parecer"),
          date("Data"),
          ...[
            "Processo",
            "Tipo",
            "Requerente",
            "Entidade",
            "Pedido",
            "Qualidade",
            "Sentido",
            "Matérias",
            "Sentido indicado pela CADA",
            "Síntese da CADA",
            "Factos e pedido",
            "Apreciação",
            "Conclusão",
          ].map(text),
          link,
        ]
      : [
          text("Título"),
          date("Data"),
          ...[
            "Referência",
            "Tipo",
            "Meio",
            "Órgãos",
            "Partes",
            "Âmbito",
            "Procedimento",
            "Temas",
            "Sentido",
            "Arquivo",
            "Identificador",
            "Contexto",
            "Fundamentação",
            "Conclusão",
          ].map(text),
        ];
    add(
      slug,
      "fichas-texto",
      cada
        ? "Pareceres da CADA · matérias, entidades e fundamentação"
        : "Deliberações da ERC · partes, temas e fundamentação",
      columns,
      async (p) => {
        const a = cada
          ? (await read<unknown[][]>(slug, path)).map((r) => ({
              year: String(r[1]).slice(0, 4),
              id: String(r[0]),
              row: [
                String(r[0]) + "/" + String(r[1]).slice(0, 4),
                ...r.slice(1, 10).map(label),
              ],
            }))
          : (await read<Record<string, unknown>[]>(slug, path)).map((r) => ({
              year: String(r.ano),
              id: String(r.id),
              row: [
                r.titulo,
                r.data,
                r.ref,
                r.tipo,
                r.meio,
                r.ocs,
                r.partes,
                r.ambito,
                r.proc,
                r.topico,
                r.sentido,
                r.arquivo,
                r.id,
              ].map(label),
            }));
        const rows: Cell[][] = [];
        const years = portion(
          p,
          Array.from(new Set(a.map((t) => t.year))).filter(
            (y) =>
              (!p.from || y >= p.from.slice(0, 4)) &&
              (!p.to || y <= p.to.slice(0, 4))
          ),
          1
        );
        for (let j = 0; j < years.length; j += 4) {
          const files = await Promise.all(
            years.slice(j, j + 4).map(async (y) => {
              if (!/^\d{4}$/.test(y)) throw Error("Invalid year");
              return {
                y,
                items: await read<Record<string, unknown>>(
                  slug,
                  (cada ? "/fichas/" : "/dados/fichas-") + y + ".json"
                ),
              };
            })
          );
          for (const { y, items } of files)
            for (const e of a.filter((t) => t.year === y)) {
              const detail = items[e.id];
              if (cada) {
                const extra = Array.isArray(detail) ? detail : [];
                rows.push([
                  ...e.row,
                  ...Array.from({ length: 5 }, (_, k) => label(extra[k])),
                  safe(label(extra[5]) ?? ""),
                ]);
              } else {
                const d = detail as Record<string, unknown> | undefined;
                rows.push([
                  ...e.row,
                  label(d?.contexto),
                  label(d?.fundamentacao),
                  label(d?.conclusao),
                ]);
              }
            }
        }
        return {
          rows,
          source: origin(slug) + path,
          note: "Uma linha por ficha pública. A pesquisa incide sobre os campos do índice e das fichas anuais. Pode haver campos por preencher.",
        };
      }
    );
  }
  return out;
}
