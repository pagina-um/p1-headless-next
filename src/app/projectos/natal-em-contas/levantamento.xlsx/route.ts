import { crc32, deflateRawSync } from "node:zlib";
import {
  allocationLabels,
  mean,
  records,
  directory,
  seasonEstimate,
  date,
  edition,
  indexed,
  method,
  pending,
  seasonAmount,
  sum,
  type Contract,
} from "../archive";

import { supplierRanking } from "../parties";

export const dynamic = "force-static";
export const runtime = "nodejs";

// Open Packaging Conventions: ZIP entries and their central directory.
function zip(files: Record<string, string>) {
  const local: Buffer[] = [],
    directory: Buffer[] = [];
  let offset = 0;
  for (const [path, xml] of Object.entries(files)) {
    const name = Buffer.from(path),
      raw = Buffer.from(xml),
      packed = deflateRawSync(raw);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(8, 8);
    header.writeUInt16LE(0x21, 12);
    header.writeUInt32LE(crc32(raw), 14);
    header.writeUInt32LE(packed.length, 18);
    header.writeUInt32LE(raw.length, 22);
    header.writeUInt16LE(name.length, 26);
    local.push(header, name, packed);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    header.copy(central, 6, 4, 30);
    central.writeUInt32LE(offset, 42);
    directory.push(central, name);
    offset += header.length + name.length + packed.length;
  }
  const index = Buffer.concat(directory),
    end = Buffer.alloc(22),
    count = Object.keys(files).length;
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(count, 8);
  end.writeUInt16LE(count, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, index, end]);
}
const xmlNs = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const relNs = "http://schemas.openxmlformats.org/package/2006/relationships";
const officeRel =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const quote = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
type Cell = string | number | null;
const letters = (n: number): string =>
  n < 26
    ? String.fromCharCode(65 + n)
    : letters(Math.floor(n / 26) - 1) + letters(n % 26);
function sheet(rows: Cell[][], widths: number[]) {
  const cols = widths
    .map(
      (w, i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`
    )
    .join("");
  const content = rows
    .map(
      (row, i) =>
        `<row r="${i + 1}">${row
          .map((v, j) => {
            if (v == null) return "";
            const ref = letters(j) + (i + 1);
            return typeof v === "number"
              ? `<c r="${ref}"><v>${v}</v></c>`
              : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${quote(v)}</t></is></c>`;
          })
          .join("")}</row>`
    )
    .join("");
  return `<worksheet xmlns="${xmlNs}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${content}</sheetData><autoFilter ref="A1:${letters(widths.length - 1)}${rows.length}"/></worksheet>`;
}
const eur = (c: number | null) => (c == null ? null : c / 100);
function contractSheet(rows: Contract[]) {
  const header = [
    "Estado",
    "Temática",
    "Âmbito",
    "Identificador",
    "Publicação",
    "Celebração",
    "Entidade adjudicante",
    "Adjudicatário",
    "Valor global (€)",
    "Preço base (€)",
    "Procedimento",
    "CPV",
    "Objecto",
    "Notas",
    "Concelhos",
    "Critério territorial",
    "Artistas e grupos",
    "Prova documental",
    "Tipo de fonte",
    "Cláusulas e páginas",
    "Parcela apurada da quadra (€)",
    "Fundamento da parcela",
    "Ficha ou anúncio oficial",
    "Ficha no PÁGINA UM",
    "Entidade adjudicante normalizada",
    "Tipo de entidade adjudicante",
    "Município da entidade",
    "Freguesia adjudicante",
    "Adjudicatário normalizado",
  ];
  return sheet(
    [
      header,
      ...rows.map((r) => [
        r.state,
        r.category,
        r.scope,
        r.id,
        r.published,
        r.signed,
        r.buyer,
        r.supplier,
        eur(r.amount),
        eur(r.basePrice),
        r.procedure,
        r.cpv,
        r.subject,
        r.note,
        r.places.join(", "),
        r.placeBasis,
        r.artists,
        r.evidence,
        r.documentType,
        r.locator,
        eur(r.seasonAmount),
        r.seasonBasis,
        [r.baseUrl, r.source].find(
          (url) =>
            url &&
            /^https:\/\/(?:www\.base\.gov\.pt|diariodarepublica\.pt)\//i.test(
              url
            )
        ) ?? null,
        "https://www.paginaum.pt/projectos/natal-em-contas/contratos/" +
          r.routeKey,
        r.parties.buyerIds.map((id) => directory.names.get(id)).join(" · "),
        r.parties.types.join(" · "),
        r.parties.towns.join(" · "),
        r.parties.parishIds
          .map((id) => directory.profiles.get(id)?.parish)
          .join(" · "),
        r.parties.supplierIds.map((id) => directory.names.get(id)).join(" · "),
      ]),
    ],
    [
      26, 28, 21, 17, 14, 14, 40, 40, 19, 19, 33, 15, 70, 90, 30, 45, 38, 38,
      30, 70, 22, 80, 74, 79, 45, 37, 45, 45, 45,
    ]
  );
}
export function GET() {
  const sheets = {
    Resumo: sheet(
      [
        ["Indicador", "Valor"],
        ["Edição", edition],
        ["Data de referência", date],
        ["Contratos indexados", indexed.length],
        ["Registos por validar", pending.length],
        ["Valor global dos contratos indexados (€)", eur(sum(indexed))],
        [
          "Valor atribuído à quadra, excluindo apoio social (€)",
          eur(sum(indexed, seasonAmount)),
        ],
        [
          "Médias estimadas imputáveis à quadra (€)",
          eur(sum(indexed, seasonEstimate)),
        ],
        [
          "Total com estimativas (€)",
          eur(sum(indexed, seasonAmount) + sum(indexed, seasonEstimate)),
        ],
      ],
      [59, 29]
    ),
    "Top 20 adjudicatários": sheet(
      [
        [
          "Indicador",
          "Posição",
          "Adjudicatário",
          "Contratos com valor",
          "Montante contratado (€)",
        ],
        ...["documentado", "global"].flatMap((basis) =>
          supplierRanking(indexed, directory, basis).map((g, i) => [
            basis === "global"
              ? "Valor global dos contratos"
              : "Valor documentado da quadra",
            i + 1,
            g.name,
            g.count,
            eur(g.amount),
          ])
        ),
      ],
      [40, 14, 65, 24, 28]
    ),
    Repartições: sheet(
      [
        [
          "Identificador BASE",
          "Concelho ou entidade",
          "Objecto",
          "Tipo de repartição",
          "Valor global indicado (€)",
          "Base da divisão (€)",
          "N.º de edições ou ciclos",
          "Média por edição ou ciclo (€)",
          "Parcela documentada da quadra (€)",
          "Estimativa incluída na quadra (€)",
          "Fundamento",
          "Fonte",
        ],
        ...records
          .filter((r) => r.allocation != null)
          .map((r) => [
            r.id,
            r.places.join(", ") || r.buyer,
            r.subject,
            allocationLabels[r.allocation!.kind],
            eur(r.amount),
            eur(r.allocation!.base),
            r.allocation!.editions,
            eur(mean(r.allocation)),
            eur(seasonAmount(r)),
            eur(seasonEstimate(r)),
            r.allocation!.note,
            r.allocation!.source || r.document || r.baseUrl,
          ]),
      ],
      [20, 32, 75, 38, 22, 22, 22, 28, 28, 28, 115, 80]
    ),
    Contratos: contractSheet(indexed),
    "Por validar": contractSheet(pending),
    Método: sheet([["Critério", "Descrição"], ...method], [45, 115]),
  };
  const names = Object.keys(sheets),
    files: Record<string, string> = {};
  const sheetType =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  files["[Content_Types].xml"] =
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${sheetType}sheet.main+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${sheetType}worksheet+xml"/>`).join("")}</Types>`;
  files["_rels/.rels"] =
    `<Relationships xmlns="${relNs}"><Relationship Id="rId1" Type="${officeRel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  files["xl/workbook.xml"] =
    `<workbook xmlns="${xmlNs}" xmlns:r="${officeRel}"><sheets>${names.map((n, i) => `<sheet name="${quote(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`;
  files["xl/_rels/workbook.xml.rels"] =
    `<Relationships xmlns="${relNs}">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${officeRel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`;
  Object.values(sheets).forEach((xml, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = xml;
  });
  return new Response(new Uint8Array(zip(files)), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="Natal_em_Contas.xlsx"',
    },
  });
}
