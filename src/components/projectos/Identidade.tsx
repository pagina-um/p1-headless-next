import { Apresentacao } from "./Apresentacao";
import { Logo } from "@/components/ui/Logo";
import { PROJECTOS, getProjecto, projectoHref } from "@/projectos/registry";
import { ProjectoIcon } from "@/projectos/icons";
import fichas from "./fichas.json";
import { Salto } from "./Salto";

function Marca() {
  return (
    <a
      className="dp-marca"
      aria-label="DATAPOLIS · Jornalismo de Dados"
      href="/datapolis"
    >
      <svg viewBox="0 0 76 76" fill="#e10012" aria-hidden="true">
        {[
          1, 0.96, 0.88, 0.62, 1, 0.9, 0.68, 0.48, 0.98, 0.74, 0.54, 0.34, 0.9,
          0.6, 0.38, 0.22,
        ].map((opacity, i) => (
          <rect
            key={i}
            x={(i % 4) * 20}
            y={Math.floor(i / 4) * 20}
            width="16"
            height="16"
            rx="2.5"
            opacity={opacity}
          />
        ))}
      </svg>
      <span>
        DATA<b>POLIS</b>
        <small>Jornalismo de dados</small>
      </span>
    </a>
  );
}
function Assinatura({ par }: { par: boolean }) {
  return (
    <div className="dp-par">
      <a className="dp-p1" href="https://paginaum.pt/" aria-label="Página UM">
        <Logo />
      </a>
      {par && (
        <a
          className="dp-cp"
          href="https://contraprova.pt/"
          aria-label="CONTRAPROVA"
        >
          <span />
        </a>
      )}
    </div>
  );
}
function Figura({ slug }: { slug: string }) {
  const p = getProjecto(slug);
  const tipo =
    slug === "memoria-estatistica-portugal"
      ? "serie"
      : p.seccao === "justica"
        ? "justica"
        : slug === "observatorio-das-urgencias"
          ? "pulso"
          : "area";
  return (
    <svg
      className="dp-arte"
      viewBox="0 0 400 220"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
    >
      <g opacity=".23">
        {Array.from({ length: 19 }, (_, j) => (
          <path key={j} d={`M${20 + j * 20} 12V209`} />
        ))}
        {Array.from({ length: 10 }, (_, j) => (
          <path key={j} d={`M10 ${20 + j * 20}H390`} />
        ))}
      </g>
      {tipo === "serie" ? (
        <>
          {[3, 5, 4, 7, 9, 7, 10, 12, 10, 13, 16, 15, 17, 19, 17, 20, 22].map(
            (h, i) => (
              <path
                key={i}
                strokeDasharray="5 3"
                strokeWidth="12"
                opacity=".53"
                d={`M${35 + i * 21} 194v-${h * 8}`}
              />
            )
          )}
          <path
            d="M34 144L98 113L139 123L201 72L246 87L307 44L367 23"
            strokeWidth="3"
          />
        </>
      ) : tipo === "pulso" ? (
        Array.from({ length: 23 }, (_, j) => (
          <path
            key={j}
            transform={`translate(0 ${-2 * j})`}
            opacity={0.18 + 0.032 * j}
            strokeWidth="1.6"
            d="M10 146H68 Q84 141 94 122T120 146 H145 L162 164 L193 65 L218 199 L239 146 H260 Q277 144 286 124 T322 146H390"
          />
        ))
      ) : tipo === "justica" ? (
        <g strokeWidth="2.4">
          <path d="M48 72L200 14L352 72Z M73 66L200 23L327 66Z M51 79H349M61 86H339 M61 178H339 M51 185H349 M40 192H360 M29 199H371" />
          {[80, 128, 176, 224, 272, 320].map((x) => (
            <path
              key={x}
              transform={`translate(${x} 0)`}
              d="M-16 92h32l-5 6h-22z M-15 172h30l-5 -6h-20z M-10 99v66M-5 99v66M0 99v66M5 99v66M10 99v66"
            />
          ))}
          <circle cx="200" cy="48" r="11" />
        </g>
      ) : (
        <>
          <path d="M12 110H98M302 110H388" strokeWidth="2" />
          <circle cx="200" cy="110" r="91" fill="var(--dp-bg)" />
          <ProjectoIcon
            name={p.icon}
            x="143"
            y="53"
            width="114"
            height="114"
            strokeWidth="1.2"
          />
        </>
      )}
    </svg>
  );
}
function tema(slug: string) {
  const area = getProjecto(slug).seccao;
  return "dp-id dp-" + area + (slug === "casos-de-politica" ? " dp-dupla" : "");
}
const introductions: Record<string, string> = {
  "memoria-estatistica-portugal":
    "Compare a evolução dos indicadores por região e por ano. Consulte os censos, inquéritos e publicações do INE.",
  "pareceres-cada":
    "Consulte as queixas e os pedidos de parecer desde 1995. Pesquise por tema, ano ou entidade pública.",
  "atlas-do-futebol":
    "Consulte resultados, classificações e marcadores. Compare os confrontos entre clubes ou selecções.",
  "sad-em-contas":
    "Compare as receitas, as dívidas e os resultados das sociedades desportivas ao longo das épocas.",
  "escolas-em-contexto":
    "Compare as notas e as taxas de conclusão de cada escola com as de alunos de perfil semelhante.",
  "atlas-dos-cursos-superiores":
    "Compare vagas, procura e notas de entrada. Saiba quantos alunos continuam no curso no ano seguinte.",
  "memoria-economica-portugal":
    "Percorra a evolução do PIB, do investimento e dos preços. Escolha um ano e compare os indicadores da economia portuguesa.",
  "estado-em-contas":
    "Compare o orçamento de cada organismo com os pagamentos efectuados e acompanhe a execução mensal.",
  "beneficios-fiscais-portugal":
    "Pesquise por nome ou NIF e consulte os montantes de cada benefício por ano, imposto e incentivo.",
  "atlas-dos-apoios-publicos":
    "Consulte os montantes atribuídos por cada entidade pública e identifique os beneficiários por ano.",
  "transparencia-dos-media":
    "Saiba quem detém cada órgão de comunicação social e consulte as contas anuais declaradas à ERC.",
  "deliberacoes-erc":
    "Pesquise decisões por ano, tema ou órgão de comunicação. Leia a síntese e consulte o documento original.",
  corpus:
    "Explore os registos de internamento que o PÁGINA UM obteve após uma longa batalha judicial.",
  "atlas-dos-internamentos":
    "Compare o número de internamentos e de doentes por diagnóstico e unidade hospitalar, de 2000 a 2024.",
  "observatorio-das-urgencias":
    "Compare a afluência e os tempos de espera por hospital. Consulte os relatórios diários e os alertas.",
  "atlas-da-mortalidade":
    "Compare os óbitos por idade e território com a média dos cinco anos anteriores e consulte os alertas.",
  "atlas-demografico":
    "Acompanhe a evolução da população do seu concelho nos censos e compare nascimentos, óbitos e migrações.",
  "atlas-imigracao":
    "Explore os dados dos 308 concelhos por nacionalidade e consulte os registos de residência e emprego.",
  "caderno-parlamentar":
    "Compare o trabalho dos deputados e consulte as intervenções em plenário e nas comissões parlamentares.",
  "patrimonio-publico-doado":
    "Consulte as doações declaradas desde 2013. Identifique quem doou, quem recebeu e o valor dos bens.",
  "natal-em-contas":
    "Compare os contratos das festas de 2026/27 por concelho e consulte os documentos de cada despesa.",
  "atlas-da-seguranca":
    "Compare os crimes registados em cada concelho, por mil habitantes e por quilómetro quadrado.",
  "casos-de-politica":
    "Siga os processos que envolvem titulares de cargos políticos e consulte as decisões dos tribunais.",
  "mapa-das-emissoes-industriais":
    "Pesquise por instalação ou concelho e compare as emissões anuais para o ar, a água e o solo desde 2007.",
  "portugal-mineiro":
    "Sobreponha as antigas concessões aos direitos mineiros em vigor e consulte os contratos por concelho.",
  "atlas-associacoes-ambiente":
    "Conheça os dirigentes das associações e consulte as contas, as subvenções e os relatórios de actividades.",
  "cinema-portugues-em-contas":
    "Consulte os apoios à produção, o número de espectadores e as receitas dos filmes estreados desde 1975.",
};

export function Cabecalho({ slug }: { slug: string }) {
  const p = getProjecto(slug);
  return (
    <header id="dp-inicio" tabIndex={-1} className={tema(slug)}>
      <div className="bg-[var(--dp-bg)]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-5 sm:py-7">
          <div className="min-w-0">
            <h1 className="!m-0 !text-[clamp(1.95rem,4.2vw,3.5rem)] !leading-[1.08]">
              <a href={projectoHref(p)}>{p.title}</a>
            </h1>
            <p className="!mt-2 text-[17px] font-semibold leading-tight text-[var(--dp-tone)] sm:text-[22px]">
              {p.kicker}
            </p>
            <p className="!mt-3 max-w-[58ch] text-pretty text-[15px] leading-[1.45] text-stone-800 sm:text-[17px]">
              {introductions[slug] ?? p.description}
            </p>
          </div>
          <div className="hidden w-[22%] max-w-[248px] shrink-0 md:block [&_.dp-arte]:w-full">
            <Figura slug={slug} />
          </div>
        </div>
      </div>
    </header>
  );
}
export function Ficha({ slug, revisto }: { slug: string; revisto?: string }) {
  const f = fichas[slug as keyof typeof fichas];
  if (!f) return null;
  const p = getProjecto(slug),
    par = slug === "casos-de-politica";
  const outros = PROJECTOS.filter((v) => v.slug !== slug && v.slug in fichas)
    .sort(
      (a, b) => Number(b.seccao === p.seccao) - Number(a.seccao === p.seccao)
    )
    .slice(0, 2);
  return (
    <div role="contentinfo" id="dp-ficha" tabIndex={-1} className={tema(slug)}>
      <div className="dp-wrap">
        <div className="dp-row">
          <div>
            <div className="dp-tag">Ficha técnica</div>
            <h2>{p.title}</h2>
          </div>
          <Salto topo />
        </div>

        <div className="my-4 divide-y divide-stone-300 border-y border-stone-300">
          <Painel title="Sobre o DATAPOLIS">
            <Apresentacao />
          </Painel>
          <Painel title={"Apresentação · " + p.title}>
            <p className="font-semibold">{p.kicker}</p>
            <p>{p.description}</p>
          </Painel>
          <Painel title={par ? "Parceria editorial" : "Edição e direcção"}>
            <Assinatura par={par} />
            <p>
              {par
                ? "PÁGINA UM e CONTRAPROVA"
                : "Jornalismo de dados do PÁGINA UM"}
            </p>
            <p>
              Direcção do PÁGINA UM · <strong>Pedro Almeida Vieira</strong>
            </p>
          </Painel>
          <Painel title="Fontes e metodologia">
            <a href={f.url} target="_blank" rel="noopener noreferrer">
              {f.source} ↗
            </a>
            <p>{f.method}</p>
          </Painel>
          <Painel title="Actualização">
            <p>{f.period}</p>
            <strong>
              {revisto
                ? "Revisão editorial · " + revisto
                : f.reference
                  ? "Referência da fonte · " +
                    f.reference.split("-").reverse().join("/")
                  : "Consulte as datas indicadas nos registos."}
            </strong>
          </Painel>
          <Painel title="Correcções e sugestões">
            <p>
              Indique o registo em causa e, se possível, a fonte que permite
              verificar a informação.
            </p>
            <a
              href={
                "mailto:pavieira@paginaum.pt?subject=" +
                encodeURIComponent("DATAPOLIS · " + p.title)
              }
            >
              pavieira@paginaum.pt
            </a>
          </Painel>
          <Painel title="Outros projectos DATAPOLIS">
            {outros.map((o) => (
              <a className="block" key={o.slug} href={projectoHref(o)}>
                {o.title} →
              </a>
            ))}
            <a className="block" href="/datapolis">
              Ver todos os projectos →
            </a>
          </Painel>
        </div>
        <div className="dp-final">
          <Marca />
          <div>
            <a href="/ficha-tecnica">Ficha do jornal</a>
            <a href="/contactos">Contactos</a>
            <a href="/politica-de-privacidade">Privacidade</a>
          </div>
          <span>© PÁGINA UM{par ? " e CONTRAPROVA" : ""}</span>
        </div>
      </div>
    </div>
  );
}

function Painel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 text-base font-semibold text-[var(--dp-ink)] hover:underline [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-xl font-normal group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="grid max-w-3xl gap-3 pb-5 pr-3 text-[15px] leading-relaxed text-stone-700 [&_a]:!underline [&_a]:underline-offset-4 [&_.dp-p1_svg]:!w-32 [&_.dp-cp_span]:!w-20">
        {children}
      </div>
    </details>
  );
}
