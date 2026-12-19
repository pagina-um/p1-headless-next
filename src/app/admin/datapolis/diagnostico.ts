import type { State, Receipt } from "./estado";

const sources: Record<string, [string, string]> = {
  "atlas-do-futebol": [
    "Calendário da FPF",
    "Repetir a consulta depois da manutenção. Preservar os jogos se a resposta for uma página de aviso.",
  ],
  "atlas-dos-cursos-superiores": [
    "Ficheiros de acesso",
    "Conferir as três fases nos ficheiros oficiais do IES ou da DGES. Rejeitar ficheiros vazios.",
  ],
  "atlas-dos-internamentos": [
    "Aguarda exportação agregada",
    "Validar o pacote de totais por ano e instituição. O CORPUS mantém a gestão autónoma.",
  ],
  "atlas-demografico": [
    "Anexo do INE",
    "Conferir o anexo municipal de nacionalidade e as séries do INE.",
  ],
  "caderno-parlamentar": [
    "Dados da Assembleia",
    "Confirmar o ficheiro de mandatos da legislatura e a lista nominal antes de recalcular o índice.",
  ],
};
export function diagnosis(slug: string, s: State) {
  const r = s.history[0];
  if (s.job) return null;
  if (r?.reason === "cancelled") return null;
  const issue = (group: string, detail: string) => ({ group, detail });
  if (r?.reason === "source") {
    const entry = sources[slug];
    return issue(
      slug === "atlas-dos-internamentos"
        ? "Aguarda exportação"
        : "Fonte incompleta",
      entry ? entry.join(" · ") : "Repetir a recolha na fonte oficial."
    );
  }
  if (r?.reason === "validation" || r?.reason === "review") {
    if (slug === "atlas-associacoes-ambiente")
      return issue(
        "Possíveis duplicações",
        "Confrontar as linhas repetidas da IGF com os documentos de pagamento. Manter os montantes anteriores até à conciliação."
      );
    return issue(
      "Validação de dados",
      slug === "sad-em-contas"
        ? "Cruzar a lista do IPDJ com os relatórios das SAD e da CMVM por exercício e perímetro contabilístico."
        : "Reconciliar contagens e divergências antes de publicar."
    );
  }
  if (r?.reason === "readback" || r?.reason === "access" || s.check?.error)
    return issue(
      "Publicação por confirmar",
      s.check?.error ||
        "Repetir a leitura da edição pública e comparar a assinatura."
    );
  if (r?.reason)
    return issue(
      "Falha técnica",
      r.reason === "expired"
        ? "A execução ultrapassou três horas."
        : "Consultar o histórico antes de repetir."
    );
  if (r?.proof && s.check?.hash && r.proof !== s.check.hash)
    return issue(
      "Edição divergente",
      "A amostra pública mudou desde a última conferência."
    );
  return null;
}
export function scheduled(r?: Receipt) {
  return (
    !!r &&
    r.action === "scheduled" &&
    !!r.run &&
    !r.run.startsWith("manual-") &&
    !!r.started &&
    !!r.proof &&
    !!r.digest &&
    ["published", "unchanged"].includes(r.outcome)
  );
}

export function matches(
  a: Record<string, unknown>,
  b: Record<string, unknown>,
  slug: string
) {
  return (
    !!a &&
    !!b &&
    a.slug === slug &&
    a.editionEvidenceVersion === 1 &&
    typeof a.sha256 === "string" &&
    /^[a-f0-9]{64}$/.test(a.sha256) &&
    a.version === a.sha256 &&
    Number.isSafeInteger(a.recordCount) &&
    Number(a.recordCount) > 0 &&
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every((k) => Object.hasOwn(b, k) && b[k] === a[k])
  );
}

// A fila descreve o próximo trabalho. A prova refere-se ao trabalho concluído.
export function summary(
  rows: (Partial<State> & { current?: boolean })[],
  now: string
) {
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Lisbon" });
  const today = day.format(new Date(now));
  const result = {
    current: 0,
    automatic: 0,
    published: 0,
    running: 0,
    waiting: 0,
    oldest: "",
  };
  for (const { job, current, history } of rows) {
    if (job?.started) result.running++;
    else if (job) {
      result.waiting++;
      if (!result.oldest || job.requested < result.oldest)
        result.oldest = job.requested;
    }
    // current é validado no servidor com a assinatura da última releitura.
    if (current) result.current++;
    const receipts =
      history?.filter(
        (r) => day.format(new Date(r.at)) === today && r.digest && r.proof
      ) || [];
    if (receipts.some(scheduled)) result.automatic++;
    if (receipts.some((r) => r.outcome === "published")) result.published++;
  }
  return result;
}
