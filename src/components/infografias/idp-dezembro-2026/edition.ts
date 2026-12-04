import edition from "./edition.json";

export { edition };
export type Party = keyof typeof edition.parties;
export type Ranking = keyof typeof edition.rankings;
export type Member = (typeof edition.members)[number];
export const members = new Map(
  edition.members.map((member) => [member.id, member])
);
export const caderno = "/projectos/caderno-parlamentar";
export const number = new Intl.NumberFormat("pt-PT", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const partyLabels: Record<string, string> = { CH: "Chega", L: "Livre" };
export const partyName = (party: string) => partyLabels[party] ?? party;
export const categories = [
  { key: "interventions", label: "Intervenções substantivas", max: 25 },
  { key: "initiatives", label: "Iniciativas", max: 25 },
  { key: "questions", label: "Perguntas e requerimentos escritos", max: 18 },
  { key: "travel", label: "Deslocações confirmadas", max: 2 },
  { key: "plenary", label: "Assiduidade no plenário", max: 20 },
  { key: "committees", label: "Participação em comissões", max: 10 },
] as const;
