# DATAPOLIS Engine — execução autónoma

## Fase 1: fiscalização, não publicação

O inventário editorial continua a ser `src/projectos/registry.ts`. O auditor redescobre as entradas em cada execução. Um projecto novo sem configuração é identificado como tal, nunca como actualizado.

**CORPUS autónomo.** O CORPUS permanece integrado editorialmente no catálogo. Só se verifica a disponibilidade da ligação pública; a sua base, microdados, acessos, actualizadores, calendários e publicação não são geridos pelo motor DATAPOLIS. Não faz parte do denominador de fecho de dados. O Atlas dos Internamentos é distinto e permanece sujeito ao fecho, usando apenas agregados ou exportações autorizadas pelo CORPUS, sem forçar a actualização da fonte autónoma. O catálogo contém actualmente 26 entradas, das quais 25 sujeitas ao fecho e uma autónoma.

O inventário técnico `scripts/datapolis/inventory.json` identifica as fontes primárias, as edições autónomas conhecidas e o estado da migração. Não guarda credenciais, endereços de administração, pistas reservadas ou microdados. A presença de uma entrada não prova a existência de um actualizador.

O workflow `.github/workflows/datapolis-audit.yml` usa apenas um servidor standard do GitHub, sem dependências adicionais, segredos, escrita no repositório, chamadas de publicação ou artefactos pagos. Executa os testes no PR. Após integração em main, agenda a fiscalização de fecho às 23h59 e a reconciliação às 04h59, no fuso Europe/Lisbon. Os disparos podem sofrer atrasos; a reconciliação não recupera sozinha uma publicação falhada. O relatório operacional detalhado não é publicado no repositório público. A execução é inconclusiva enquanto faltarem manifestos normalizados.

## Comandos

```sh
node --check scripts/datapolis/audit.mjs
node scripts/datapolis/audit.mjs --self-test
node scripts/datapolis/audit.mjs
node scripts/datapolis/audit.mjs --close
node scripts/datapolis/audit.mjs --previous-day
```

A saída da auditoria distingue página legível, manifesto legível, fonte bloqueada, consulta antiga e publicação apenas declarada. Um código de saída 2 indica cobertura incompleta; 1 indica falha do auditor. O fecho atrasado depois da meia-noite é atribuído ao dia civil anterior até às 04h59. A execução de recuperação verifica o dia anterior; a auditoria não pode reconstruir retrospectivamente uma prova que não foi guardada. Um manifesto legível não certifica, por si, a integridade da base que os leitores consultam.

## Contrato de manifesto v1

O alojamento original deve expor um documento JSON público, exclusivamente com metadados não reservados. O manifesto deve referir-se à versão efectivamente servida. Os campos são:

| Campo | Significado |
| --- | --- |
| schemaVersion | 1 |
| slug | Identificador do registo editorial |
| version | Identificador imutável da edição |
| sha256 | Hash SHA-256 do conjunto de dados publicado, ou índice canónico dos seus ficheiros |
| recordCount | Contagem inteira não negativa, definida na metodologia |
| dataCutoff | Último dia dos dados (YYYY-MM-DD), não o dia da conferência |
| sourceCheckedAt | Hora ISO 8601 com fuso da última conferência completa |
| publishedAt | Hora real ISO 8601 da publicação da edição, sem alterações artificiais |
| validatedAt | Hora ISO 8601 de validação da edição servida |
| validationPassed | true apenas após os testes próprios do projecto |
| sourceResult | changed ou unchanged, nunca presumir ausência de novidades |
| sources | Lista de objectos com id, checkedAt e status (ok/unavailable) |

Não publicar metadados que revelem informação reservada. Para projectos com dados sujeitos a controlo de acesso, só se admitem contagens e metadados cuja divulgação esteja autorizada. O CORPUS autónomo não tem de fornecer este manifesto. A verificação do hash e das contagens da edição pública por uma segunda via continua obrigatória antes de declarar uma migração concluída.

## Migração de cada projecto

A migração é feita no repositório ou alojamento original, em separado, com a autorização e credenciais existentes. Cada actualizador deve executar a recolha incremental, guardar a edição anterior, validar esquema/chaves/unidades/totais/proveniência e aplicar alterações de forma atómica e reversível, sob um bloqueio de concorrência. Falhas da fonte mantêm a última edição válida. Publicar apenas após validação e confirmar por releitura pública da versão exacta. Não duplicar rotinas activas.

A actualização editorial de Casos de Política mantém verificação humana/documental e as protecções de main; não é uma importação automática de alegações. Os microdados reservados do CORPUS não podem ser copiados para este repositório.

O inventário classifica 8 projectos com rotina técnica existente, 1 com rotina editorial, 1 plataforma autónoma fora do fecho (CORPUS), 1 projecto com fonte de acesso condicionado (Atlas dos Internamentos) e 15 para os quais falta localizar/validar o colector autónomo. Estes estados são um mapa de migração, não um certificado de execução. Só activar um manifesto no inventário após verificar o seu URL e contrato, e só desactivar uma rotina antiga após comprovar o funcionamento autónomo, a recuperação de falhas e a publicação. O painel privado mantém o controlo editorial e o histórico de falhas.


## Evidência das edições nativas e colector BASE

Os endereços `/projecto/casos-de-politica/edicao-publica` e `/projectos/natal-em-contas/edicao-publica` devolvem exclusivamente a data da edição, o SHA-256 calculado sobre os registos públicos efectivamente utilizados pela aplicação e as contagens. Não certificam recolha de fontes, validação editorial ou hora de publicação. O auditor regista essa evidência num estado intermédio, sem considerar concluído o fecho diário. Os endereços não têm efeitos de escrita nem exigem uma nova base.

O colector único `scripts/datapolis/base-v2.mjs` prepara a recolha de candidatos para o Natal em Contas, sem publicação automática. A activação aguarda autorização do IMPIC, confirmação dos termos e teste autenticado. Consultar [migração BASE V2](datapolis-base-v2.md) para os comandos, salvaguardas e reconciliação editorial. O programa não é executado contra a API autenticada no workflow público; apenas os testes sintéticos são executados.

## Limites e custos

Não contratar serviços, activar servidores pagos, criar novas credenciais ou mudar permissões sem autorização. A fase de leitura usa o alojamento de execução gratuito standard do repositório público, sem armazenamento adicional de artefactos. A eventual publicação automática nos alojamentos existentes exige confirmar limites e facturação antes de a activar. O GitHub pode atrasar disparos e suspender agendamentos de repositórios públicos inactivos. Manter a Central actual enquanto durar a transição.

Esta intervenção é transversal à DATAPOLIS e acrescenta scripts, documentação, um workflow de fiscalização e dois endereços de metadados públicos; não muda a interface, as bases, a configuração da Vercel, WordPress ou os endereços públicos.
