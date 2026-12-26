# Ordem manual do DATAPOLIS

A pedido expresso de Pedro, a Central pode efectuar uma passagem manual única,
independente dos horários, mesmo com as recorrências suspensas e sem pedidos
prévios na interface administrativa. O operador utiliza a ligação de produção
já autorizada. A interface e a sua autenticação mantêm-se inalteradas.

Antes de aceder à base privada, consultar as instruções operacionais da Central
original (Automation_617789d36c108191b54e41eebe85c80e), confirmar a revisão e as
assinaturas dos três ficheiros do operador e reler catálogo e registo em main.
Conferir CORPUS separadamente; é autónomo e fora da fila.

Escolher um identificador único `manual-<data/hora UTC>-<sufixo>` por ordem
expressa. Usar o mesmo identificador em todos os projectos e, se necessário,
ao retomar essa mesma ordem. Não criar uma tarefa agendada. A reserva e o
fecho continuam sujeitos ao compare-and-swap por projecto e às três horas de
validade.

Comandos JSON do operador (apenas stdin com as ligações já configuradas,
conforme a Central; nunca imprimir os segredos):

- `{"action":"list","run":"manual-<identificador>"}` — estado da fila e
  recibo dessa ordem, se existir no histórico conservado.
- `{"action":"manual","slug":"<projecto>","run":"manual-<identificador>"}` —
  cria e reserva atomicamente uma actualização sem pedido pendente, ou reserva
  um pedido de actualização em espera conservando o seu identificador e hora.
  É independente do último recibo positivo. Proibição de reserva se houver
  trabalho activo, pedido de reposição em espera ou recibo da mesma ordem.
- `busy` / `lease`: não publicar nem interferir com a reserva; reler
  `list`. `recorded`: já existe um recibo dessa ordem (incluindo falha);
  reler o recibo e não repetir a tarefa. Uma resposta de rede perdida não
  autoriza repetir a escrita automaticamente.
- Verificar e fechar cada projecto antes de passar ao próximo. Antes da
  publicação, confirmar na fila o mesmo ID, `job.run`, e prazo de reserva.
  Recolher fontes, validar, publicar apenas se houver alterações verificadas,
  reler produção e confirmar pesquisa. Guardar as edições seguras.
- `probe` e `finish` conservam o contrato de prova anterior. O `finish`
  tem obrigatoriamente de incluir o ID da reserva e o mesmo `run` para uma
  reserva manual. Se não for possível comprovar sucesso, fechar com
  `outcome:"partial"` e motivo permitido, sem inventar prova.
- Usar `list` para confirmar o recibo e o identificador, incluindo falhas.
  Não apagar históricos nem inventar um ciclo agendado. A deduplicação por
  identificador abrange os recibos conservados (até 30 por projecto).

As reservas manuais têm `action:"update"` e o identificador `run` começado
por `manual-`. A acção `scheduled` mantém-se reservada às execuções agendadas.
A mudança não altera horários, não reactiva recorrências e não cria uma
interface pública de escrita.

Teste sem credenciais nem acesso à produção:
`node --no-warnings --test scripts/datapolis/reservas.test.mjs`.
