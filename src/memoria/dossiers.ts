import stories from "./dossiers.json";
import { inSection, type Entry, type Tag } from "./archive";

type Story={id:Tag|"acesso";title:string;lead:string;body:string[]};
export const dossiers:Story[] = [
  ...stories.map(s=>({...s,id:s.id as Tag,lead:s.id==="ocultos"?"/2026/10/27/ajuste-directo-de-meio-milhao-de-euros-ocultado-durante-seis-anos":s.lead})),
  {id:"covid",title:"A pandemia",lead:"/2026/06/14/covid-19-nos-hospitais-internamentos-e-obitos",body:[
    "Durante meses, à hora do almoço, os portugueses ficaram a saber quantas pessoas tinham entrado nos hospitais com covid-19. Para se saber quantas lá tinham entrado por outro motivo e de lá tinham saído com covid-19, ou nem sequer de lá tinham saído vivas, foi preciso esperar anos.",
    "O leitor encontrará aqui, por ordem de publicação, as perguntas que o PÁGINA UM foi fazendo à Direcção-Geral da Saúde, as contas que fez com os números dos boletins e as que só pôde fazer quando teve acesso aos registos dos internamentos. Sugiro-lhe um exercício. Comece pelos artigos mais antigos e veja o que se podia concluir, em cada data, com os dados que então nos facultavam."
  ]},
  {id:"acesso",title:"O direito de saber",lead:"/2026/12/10/tribunal-condena-policia-judiciaria-a-mostrar-documentos-sobre-bens-apreendidos",body:[
    "Quanto tempo demora a tirar uma fotocópia? Depende. Se o original estiver na posse de uma entidade pública e a cópia se destinar a um jornalista, convém fazer a pergunta em anos. E, para o cálculo, talvez seja prudente conhecer a distribuição de serviço no Tribunal Administrativo de Lisboa.",
    "Cada um destes processos começou com um pedido do PÁGINA UM. Nuns casos, para consultar uma acta. Noutros, para ler um contrato ou conhecer o destino de um automóvel apreendido. Reunimos aqui as queixas à Comissão de Acesso aos Documentos Administrativos e os processos nos tribunais. Ao ler uma sentença favorável ao jornal, faça o favor de reparar na data do pedido."
  ]}
];
export const groups = [
  { title:"Estado e dinheiro público", colour:"#863c30", ids:["contratos","municipios","hospitais","advogados","ocultos","bens"] },
  { title:"Sociedade e saúde", colour:"#164c5b", ids:["escolas","gloria","vacina","corpus","farma","covid"] },
  { title:"Imprensa e Justiça", colour:"#423b59", ids:["tribunal","erc","media","poligrafo","acesso"] },
];
const covers:Record<string,[string,string]>={
  contratos:["#802d21","Que faz uma serralharia de Guimarães nas obras de um bloco operatório em Faro? Seguimos o dinheiro dos ajustes directos."],
  municipios:["#6c4221","Em Faro, um contrato de transporte escolar de 1,06 euros custava afinal 370 mil. Fomos conferir as contas das câmaras."],
  hospitais:["#16535b","Só no Hospital de Braga contámos 1.354 ajustes directos que escaparam ao escrutínio público."],
  advogados:["#48304b","Quanto custa uma hora de advogado ao contribuinte? Na Faculdade de Medicina da NOVA, a conta chegou aos 240 euros."],
  ocultos:["#32373d","Um contrato de meio milhão de euros levou seis anos a aparecer. Quantos ficam por conhecer no Portal BASE?"],
  bens:["#24435d","Depois de apreenderem um automóvel, quem fica com as chaves? O que pedimos à PSP, à GNR e à Polícia Judiciária."],
  escolas:["#893d20","Os pais foram à escola a uma reunião. Saíram de lá com um contrato. Como chegaram os vendedores de cursos às salas de aula?"],
  gloria:["#74501b","Em 2020, o cabo de aço custou 7.783 euros à Carris. Reconstituímos as compras e as decisões que antecederam o desastre."],
  vacina:["#254864","Quem passou à frente de quem? Dos primeiros nomes na lista da vacinação aos e-mails discutidos em tribunal."],
  corpus:["#075552","O que contam 38 milhões de registos de internamentos sobre o que acontece aos doentes dentro dos hospitais portugueses?"],
  farma:["#64425a","Viagens, congressos e honorários. Quanto receberam os médicos e as suas sociedades científicas dos laboratórios?"],
  tribunal:["#552536","Depois de publicarmos as notícias, chegaram as notificações. As acusações, as audiências e as decisões dos juízes."],
  erc:["#393565","Para ler sete anos de actas de quem fiscaliza os jornais, o PÁGINA UM teve de recorrer ao tribunal."],
  media:["#773832","Quando uma empresa paga para aparecer no jornal, como distingue o leitor uma reportagem de um anúncio?"],
  poligrafo:["#2c4951","Quantas partilhas bastam para uma publicação ser considerada «bastante partilhada»? Fomos verificar os verificadores."],
  covid:["#114956","Quantos doentes entraram no hospital sem covid-19 e lá foram infectados? Dos boletins da DGS aos registos dos internamentos."],
  acesso:["#64342b","Entre pedir um documento e recebê-lo cabem, por vezes, anos. As queixas à CADA e os processos do jornal nos tribunais administrativos."]
};
export function identity(id:string){
  const [ink,summary]=covers[id]??["#26313b",""];
  return {ink,summary,section:groups.find(g=>g.ids.includes(id))?.title};
}
export function related(entries:Entry[],current:string) {
  return dossiers.filter(d=>d.id!==current).map(d=>({
    ...d,count:entries.filter(e=>inSection(e,d.id)).length,
  })).filter(d=>d.count).sort((a,b)=>b.count-a.count).slice(0,4);
}
