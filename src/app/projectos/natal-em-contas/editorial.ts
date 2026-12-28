// Formatação editorial. Não altera os registos, identificadores ou documentos do BASE.
const minor = new Set("a o as os de da do das dos à às ao aos e em na no nas nos com por para pelo pela pelos pelas entre ou sem sob sobre um uma uns umas até através and of the".split(" "));
const initials = new Set("UHF NAV IPO SIMAB EGEAC ACIFF ACC ACIS APS AVK BDB BIPP BTTB CEA CMA CMR CNP COPS CRL CTT EIM EMP EPB EPE EVS FIA GNO HMS ICA II III IV VI VII VIII IX JJEP MTM NOS OFB PHPH PIEP PLW PRG QDQ RAM RAR SCTM SDNM SFS SFX SGS SIC SIG SLU SMAS SUCH TEC TTSL TVI UAC UNL VIP VTE WCA APDTM INESC SIMAS ADENE GESAMB GESBA CIMBAL SIMAB CENTITVC EHATB APEPO IPSS DJ LED RGB BASE CP CPN AD CCP SAAS FORB DECAS DICP IVA NIF".split(" "));
const common = new Set("rubrica lúdicos ligação concelho bolos iniciativas luminoso actividade cedência paradas diversão infantil árvores lançamento pirotécnicos realizar lúdico casinhas inauguração ruas duas sombrinhas participantes policiamento incluindo viaturas autocarro condutor colectivo coletivo adultos insufláveis convívio bar aberto bartender visita guiada privada seus seu activação comércio ceia autarquia árvore pirotécnico workshops programas expressão artística oficina associados livros promovidas piromusical multimédia especializados diversões aquisição aquisições serviço serviços fornecimento fornecimentos prestação prestações contratação contrato contratos aluguer locação compra ajuste directo consulta prévia concurso público procedimento simplificado produção organização realização gestão exploração execução concepção instalação montagem montagens desmontagens desmontagem colocação transporte assistência manutenção vigilância segurança apoio coordenação logística técnico técnicos técnica técnicas operacionalização monitorização respectivo funcionamento material materiais sistemas sistema som luz luzes ecrã ecrãs vídeo áudio palco palcos estruturas estrutura equipamento equipamentos sanitários iluminação iluminações decorativa decorativas festiva festivas natalícia natalícias natalício natalícios alusiva alusivas alusivos decoração ornamentação enfeites motivos publicidade divulgação promoção cartazes postais impressões impressão bilhetes ingressos espectáculos espectáculo concerto concertos animação animações musical musicais actuação actuações artistas banda bandas música actividades desportivas culturais cultural programa programação evento eventos festas festa festejos celebração comemorações quadra época período ano anos mês dia noite fim dias durante âmbito espaço espaços públicos diversos diversas crianças criança sénior seniores idosos almoço almoços jantar jantares confraternização lanche lanches refeições alimentação restauração catering confecção produtos bens géneros alimentares cabaz cabazes brinquedos presentes ofertas oferta lembranças funcionários trabalhadores colaboradores famílias carenciadas social lote lotes mercado mercados feiras tenda tendas pista gelo carrossel comboio turístico temático pirotecnia fogo artifício passagem decorativos eléctricos energia eléctrica distribuição campanha tradicional dinamização audiovisuais municipais alugueres refeição respectiva respectivos iluminar para".split(" "));
const upperFirst = (s:string) => s.charAt(0).toUpperCase()+s.slice(1);
const clean = (s:string) => s.trim().replace(/\s+/g," ").replace(/\s+[-–—]\s+/g," – ").replace(/\s+,/g,",").replace(/,(?=[A-Za-zÀ-ÿ])/g,", ");
const words = /[a-zA-ZÀ-ÖØ-öø-ÿ]+/g;
export function entidade(s:string) {
  const text=clean(s).replace(/\bS\.\s*A\.(?=\s|$)/gi,"SA");
  return text
    .replace(words,(w:string,i:number)=>{
      const low=w.toLowerCase();
      if(low==="lda") return "Lda";
      if(low==="sa" && w!=="Sa")return "S.A.";
      if(low==="unip")return "Unip";
      if(w.length===1 && (text[i+1]==="." || w==="É"))return w.toUpperCase();
      if(i && minor.has(low) && w!=="É")return low;
      if(initials.has(w)|| (w.length<=2 && w===w.toUpperCase()))return w;
      return w===w.toUpperCase() ? upperFirst(low) : upperFirst(w);
    })
    .replace(/\bLda\b\.?/g,"Lda.").replace(/\bS\.A\.\.+/g,"S.A.")
    .replace(/\bUnip\.?\s*Lda\./g,"Unipessoal, Lda.")
    .replace(/\bUnipessoal Lda\./g,"Unipessoal, Lda.")
    .replace(/([^,.\s]) (Lda\.|S\.A\.)$/,"$1, $2");
}

export function titulo(s:string){
  const text=clean(s);
  const out=text.replace(words,(w:string,i:number)=>{
    const low=w.toLowerCase();
    if(w==="É")return w;
    if(/^(?:[A-Z]{2,8}[-_/])+$/.test(text.slice(0,i)) && w.length<=6)return w;
    if(initials.has(w) || (w===w.toUpperCase() && w.length>1 && /[\d/]/.test(text[i+w.length]||"") && w.length<=5))return w;
    if(low==="natal")return "Natal";
    if(low==="n")return w;
    if(!i && /[a-zà-ÿ]/.test(w.slice(1)))return upperFirst(w);
    if(!i || /(?:^|\d|\d\/[A-Z]+)\s*[–:_]\s*$/.test(text.slice(0,i)))return upperFirst(low);
    if(common.has(low)||minor.has(low))return low;
    if(w===w.toUpperCase() && w.length>1)return upperFirst(low);
    return w;
  });
  return upperFirst(out.replace(/\bDireto\b/g,"Directo").replace(/\bdireto\b/g,"directo").replace(/\bConvivio\b/gi,"convívio").replace(/\bpirotecnico\b/gi,"pirotécnico").replace(/\bEspetaculo\b/gi,"espectáculo").replace(/passagem de ano/gi,"Passagem de Ano")
    .replace(/ano novo/gi,"Ano Novo")
    .replace(/pai natal/gi,"Pai Natal")
    .replace(/luz som e vídeo/gi,"luz, som e vídeo"));
}
