# Audiência — acessos individuais

- /audiencia encaminha para /audiencias, com autenticação quando necessária.
- /audiencias/administracao só é acessível a pavieira@paginaum.pt, autenticado por código entregue ao próprio endereço.
- Novo endereço: confirmação por código de 12 caracteres, pedido pendente, notificação ao administrador. Aprovação/revogação no painel, nunca por simples clique num e-mail. A aprovação envia aviso ao leitor; o próximo código permite entrar.
- Redis existente (REST /pipeline, um comando de cada vez; alterações compostas mantêm atomicidade via EVAL): chaves segregadas p1:audiencia:access:v2:prod ou :test e namespace específico. Guarda pedidos, digest de códigos de utilização única, sessões opacas com validade de 8 horas e registo das últimas 1000 alterações. Cada consulta valida a autorização e a geração actual. Revogar e voltar a autorizar não reactiva sessões antigas. Falhas de armazenamento bloqueiam novas consultas. Não revoga ficheiros anteriormente exportados.
- Postmark existente: remetente EMAIL_FROM_ADDRESS ou geral@paginaum.pt, stream outbound; sem registo dos códigos, endereços, tokens ou respostas nos logs da aplicação. Preview envia códigos apenas ao administrador e não envia notificações a leitores reais.
- O modo anterior só se mantém enquanto AUDIENCIAS_ACCESS_ENABLED não for true; quando activo, as credenciais partilhadas e cookies antigos deixam de funcionar na área de audiência. Não activar sem validar primeiro a entrada da direcção.

## Configuração

AUDIENCIAS_ACCESS_ENABLED=true
AUDIENCIAS_ACCESS_NAMESPACE=individual-preview-162 (preview) ou individual-prod-v2 (produção)

Reutiliza KV_REST_API_URL, KV_REST_API_TOKEN e POSTMARK_SERVER_TOKEN existentes, sem copiar ou revelar os respectivos valores. Nenhuma nova subscrição. Os testes usam segredos fictícios, uma verificação de armazenamento isolada com TTL na preview e a API de teste de Postmark (sem envio de mensagens reais). O limite e o custo incremental de utilização dependem dos serviços existentes.

A consulta de dados usa VERCEL_ANALYTICS_* existentes. A preview desta branch não recebe o token de Analytics reservado a outra branch, por isso não deve apresentar dados reais antes de o token de leitura ser autorizado para ela. Nunca copiar tokens através de logs, respostas HTTP ou Git.

## Critérios de aceitação

1. Build, lint e testes no ramo, incluindo o fluxo individual com Redis e Postmark simulados.
2. Sem configuração, o modo novo falha fechado; acesso directo a /audiencias/dados é negado.
3. Pedir código com o e-mail do administrador na preview; confirmar recepção sem partilhar o código.
4. Testes automatizados: confirmar e-mail de leitor fictício, pedido pendente, notificação simulada, ausência de sessão antes da autorização; verificar aprovação, login, tentativa de administração por leitor, revogação imediata, reaprovação e logout.
5. Validar visualmente o menu no computador e telemóvel. Só então decidir a publicação.
6. Confirmar política de conservação dos pedidos e do histórico de alterações; informar titulares. A actualização da versão não revoga ficheiros anteriormente descarregados.
