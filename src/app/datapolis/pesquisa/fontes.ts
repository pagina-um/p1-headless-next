import headings from "./rubricas.json";
import minerals from "./mineiro.json";
import { gunzipSync } from "node:zlib";
import { catalog } from "../../admin/datapolis/catalogo";
import { directoryRows, medicineDirectoryPath, pharmacovigilanceSlug } from "@/projectos/farmacovigilancia";
import { records as cases } from "../../projecto/casos-de-politica/_lib/data";
import { records as contracts } from "../../projectos/natal-em-contas/archive";

const paths: Record<string, string[]> = {
  [pharmacovigilanceSlug]: [medicineDirectoryPath],
  "atlas-da-mortalidade": ["/dados/mapa.json"],
  "pareceres-cada": ["/indice.json"],
  "atlas-da-jurisprudencia": [
    "/meta.json",
    "/catalogo.json",
    "/descritores.bin",
  ],
  "tribunal-de-contas": ["/pesquisa.json"],
  "o-estado-compra": ["/data/index"],
  "empresas-em-rede": ["/dados/temas.json"],
  "municipios-em-contas": ["/dados/datapolis/pesquisa.json"],
  "os-interesses-do-poder": ["/dados/datapolis/pesquisa.json"],
  "quem-manda-nas-empresas": ["/dados/datapolis/pesquisa.json"],
  "farmaceuticas-imprensa": ["/dados/datapolis/pesquisa.json"],
  "saude-as-claras": ["/data/arquivo.json"],
  "atlas-da-seguranca": [
    "/dados/rasi-tipos.json",
    "/dados/rasi-territorios.json",
    "/dados/apav-apoios.json",
  ],
  "ensaios-clinicos-portugal": ["/dados/datapolis/pesquisa.json"],
  "a-agua-que-bebemos": ["/dados/datapolis/pesquisa.json"],
  "atlas-incendios-rurais": ["/dados/datapolis/pesquisa.json"],
  "atlas-associacoes-ambiente": ["/data.json"],
  "atlas-dos-internamentos": ["/dados/indice.json", "/dados/catalogo.atlas"],
  "memoria-estatistica-portugal": ["/dados/indice.json"],
  "mapa-das-emissoes-industriais": ["/data/atlas.json", "/data/limiares.json"],
  "cinema-portugues-em-contas": ["/"],
  "beneficios-fiscais-portugal": ["/data/measures.json", "/data/summary.json"],
  "patrimonio-publico-doado": ["/data/arquivo.json"],
  "atlas-imigracao": ["/dados/pesquisa.json", "/dados/emprego.json"],
  "atlas-dos-cursos-superiores": [
    "/dados/indice.json",
    "/dados/percurso/2026.json",
  ],
  "escolas-em-contexto": ["/data/catalogo.json"],
  "liberdade-de-imprensa": ["/dados/datapolis/registos.json"],
  "transparencia-dos-media": ["/dados/pesquisa-global.json"],
  "deliberacoes-erc": ["/dados/indice.json"],
  "atlas-do-futebol": ["/data/catalogo.pack", "/data/equipas.pack"],
  "quem-vive-dos-fundos-europeus": ["/data/names.bin", "/data/titles.bin"],
  "atlas-dos-apoios-publicos": [
    "/data/actual/manifest.json",
    "/data/actual/donors.json.gz",
  ],
  "atlas-demografico": ["/edicao/actual.json"],
  "sad-em-contas": ["/data.js"],
  "memoria-economica-portugal": ["/dados/catalogo.json"],
  "estado-em-contas": ["/data/manifest.json"],
  "observatorio-das-urgencias": ["/data/current.json"],
  "palavra-de-governo": ["/dados/datapolis/registos.json"],
  "governantes-e-as-suas-redes": ["/db.json"],
  "fora-de-ordem": ["/dados/datapolis/registos.json"],
  "caderno-parlamentar": ["/data/index.json", "/data/actas.json"],
};

// Public directory labels from the embedded mineral atlas and selected edition headings.
// These remain searchable during an upstream outage.
export const labels: Record<string, string[]> = {
  "quem-vive-dos-fundos-europeus": [
    "Plano de Recuperação e Resiliência",
    "PRR, Portugal 2030 e FAMI 2030",
    "Fundo para o Asilo, a Migração e a Integração",
    "Fundos europeus, beneficiários, intermediários, adjudicantes e fornecedores",
  ],
  "municipios-em-contas": [
    "Contas de gerência dos 308 municípios portugueses",
    "Receita cobrada, impostos, despesa paga e transferências",
    "Dívida municipal e limites de endividamento por concelho",
  ],
  ...headings,
  "saude-as-claras": [
    "INFARMED · Contribuições e aceitações de benefícios",
    "Beneficiários e financiadores de apoios nos sectores dos medicamentos e dispositivos médicos",
  ],
  "os-interesses-do-poder": [
    "Entidade para a Transparência · Registo de interesses",
    "Titulares de cargos políticos, deputados, governantes, autarcas e dirigentes partidários",
    "Declarações de substituição, funções, participações sociais e serviços prestados",
  ],
  "quem-manda-nas-empresas": [
    "GLEIF · Identificador internacional de entidade jurídica (LEI)",
    "Empresas-mãe directas e finais, grupos económicos e consolidação de contas",
    "Contratação pública e ligações internacionais por NIPC",
  ],
  "liberdade-de-imprensa": [
    "Liberdade de imprensa em Portugal",
    "Jornalistas e órgãos de comunicação social afectados",
    "Recusas de acesso a documentos administrativos e pareceres da CADA",
    "Agressões, ameaças e processos judiciais",
  ],
  "memoria-economica-portugal": [
    "Salário mínimo a preços da época",
    "Salário mínimo a preços de 2025",
    "Dívida pública em percentagem do PIB",
  ],
  "observatorio-das-urgencias": [
    "Serviço de Urgência Médico-Cirúrgica",
    "Acidente vascular cerebral",
    "Centros de trauma",
    "Triagem de Manchester",
  ],
  "palavra-de-governo": [
    "Programas dos Governos Constitucionais desde 1976",
    "Medidas por Governo e sector, diplomas e provas de execução",
    "Índice de Cumprimento Governativo",
  ],
  "governantes-e-as-suas-redes": [
    "Governantes de Portugal desde 1974",
    "Primeiros-ministros, ministros, secretários e subsecretários de Estado",
    "Percursos profissionais, empresas, instituições e redes de relações",
  ],
  "fora-de-ordem": [
    "Linguagem de confronto nos debates parlamentares",
    "Assembleia Constituinte e Assembleia da República",
    "Calão, insultos, acusações, ordens hostis e rótulos políticos",
    "Rankings e gráficos por deputado, partido, ano civil e legislatura",
  ],
  "portugal-mineiro": minerals,
};

export const slugs = Object.keys(catalog);
async function read(slug: string, p: string, signal: AbortSignal) {
  // No query text, request headers or arbitrary URLs are forwarded.
  const origin =
    slug === "atlas-imigracao"
      ? "https://atlas-imigracao-pagina-um.pav-1969.chatgpt.site"
      : new URL(catalog[slug].probe).origin;
  const res = await fetch(origin + p, {
    redirect: "error",
    cache: "no-store",
    signal,
  });
  if (!res.ok || !res.body) throw Error("Unavailable");
  const reader = res.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 10000000) {
      await reader.cancel();
      throw Error("Oversized");
    }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  const s = (
    bytes[0] === 31 && bytes[1] === 139
      ? gunzipSync(bytes, { maxOutputLength: 26000000 })
      : bytes
  )
    .toString("utf8")
    .trim();
  if (p === "/")
    return JSON.parse(
      s.match(
        /<script id="data" type="application\/json">([\s\S]*?)<\/script>/
      )?.[1] ?? ""
    );
  if (p === "/data.js")
    return JSON.parse(
      s.replace(/^window\.SAD_DATA\s*=\s*/, "").replace(/;$/, "")
    );
  return JSON.parse(s);
}

function collect(value: unknown, rows: Set<string>, depth = 0) {
  if (depth > 14) return;
  if (typeof value === "string") {
    if (
      value.length >= 3 &&
      value.length <= 1800 &&
      /[A-Za-zÀ-ÿ]{3}/.test(value) &&
      !/https?:|@|[<>]|\d{7}|\w{35}|\d{3} \d{3} \d{3}/i.test(value)
    )
      rows.add(value.replace(/\s+/g, " ").trim());
  } else if (value && typeof value === "object") {
    for (const v of Object.values(value))
      if (typeof v !== "number") collect(v, rows, depth + 1);
  }
}
export async function records(slug: string, signal: AbortSignal) {
  const rows = new Set<string>(labels[slug] ?? []);
  if (slug === "casos-de-politica")
    collect(
      cases.map((c) => [c.title, c.summary, c.detail]),
      rows
    );
  if (slug === "natal-em-contas")
    collect(
      contracts.map((c) => [c.subject, c.buyer, c.supplier, c.places]),
      rows
    );
  let partial = false;
  for (const p of paths[slug] ?? []) {
    try {
      let value = await read(slug, p, signal);
      if (slug === "saude-as-claras")
        value = value.rows.map((row: unknown[]) => [row[4], row[5]]);
      if (slug === "quem-vive-dos-fundos-europeus" && p === "/data/names.bin")
        value = value.slice(1).map((r: unknown[]) => [r[1], r[4]]);
      if (slug === pharmacovigilanceSlug)
        value = directoryRows(value).map(([name, , original]) => [name, original]);
      if (slug === "o-estado-compra") {
        // Only the dimensions and names already present in the public index.
        // Never forward the query or index identifiers or review metadata.
        if (
          value?.manifest?.slug !== slug ||
          value.manifest.validationPassed !== true ||
          !/^[a-f0-9]{64}$/.test(value.version) ||
          value.version !== value.manifest.sha256 ||
          !Number.isSafeInteger(value.n) ||
          value.n <= 0 ||
          value.n !== value.manifest.recordCount ||
          value.v !== value.manifest.cents
        )
          throw Error("Invalid purchase index");
        const names: string[] = [];
        for (const key of ["methods", "regions", "years", "b", "s"]) {
          const group = value[key];
          if (!Array.isArray(group) || !group.length)
            throw Error("Missing purchase dimension");
          for (const row of group) {
            const name = key === "b" || key === "s" ? row.name : row.k;
            if (typeof name !== "string" || !name.trim())
              throw Error("Missing public label");
            names.push(
              key === "years"
                ? "Contratos públicos publicados em " + name
                : name
            );
          }
        }
        value = [
          "Contratação pública · Portal BASE · IMPIC",
          "Preço contratual, adjudicantes, adjudicatários e procedimentos",
          ...names,
        ];
      }
      if (slug === "atlas-demografico") {
        if (!/^[a-f0-9]{64}$/.test(value.versao))
          throw Error("Invalid edition");
        value = await read(
          slug,
          "/edicoes/" + value.versao + "/dados/catalogo.json",
          signal
        );
      }
      if (slug === "estado-em-contas") {
        if (!/^catalogo-[a-f0-9]+\.bin$/.test(value.catalog))
          throw Error("Invalid edition");
        value = (await read(slug, "/data/" + value.catalog, signal)).values;
      }
      if (slug === "observatorio-das-urgencias") {
        if (!/^[a-f0-9]{20}$/.test(value.version))
          throw Error("Invalid edition");
        value = await read(
          slug,
          "/data/v/" + value.version + "/core.json",
          signal
        );
      }
      collect(
        slug === "atlas-da-mortalidade"
          ? value.features.map((f: { name: string }) => f.name)
          : value,
        rows
      );
    } catch {
      partial = true;
    }
  }
  return {
    raw: Array.from(rows).join("\n").normalize("NFC"),
    partial: partial || !rows.size,
  };
}
