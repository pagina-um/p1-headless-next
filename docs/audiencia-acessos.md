# Audiência — acessos individuais

- /audiencia encaminha para /audiencias, com autenticação quando necessária.
- /audiencias/administracao só é acessível a pavieira@paginaum.pt, autenticado por código entregue ao próprio endereço.
- Novo endereço: confirmação por código de 12 caracteres, pedido pendente, notificação ao administrador. Aprovação/revogação no painel, nunca por simples clique num e-mail. A aprovação envia aviso ao leitor; o próximo código permite entrar.
- Reutiliza a base Turso configurada no projecto. O Redis existente rejeitou as operações de leitura e escrita no ambiente de teste; não se altera a sua configuração nem se afecta a utilização editorial. A nova tabela de acessos é p1_audience_v3_test_<namespace> na preview e p1_audience_v3_prod_<namespace> em produção. Nenhuma tabela editorial é alterada. A inicialização da tabela, índice e trigger é idempotente.
- Guarda pedidos, digests de códigos de utilização única, sessões opacas com validade de oito horas e até 1000 alterações de permissões. Os limites de tentativas, consumo de códigos e alterações de estado são atómicos. As verificações de identidade usam transacções imediatas encaminhadas para o primário, sem cache de autorizações. Revogar e voltar a autorizar não reactiva sessões antigas. Falhas de armazenamento bloqueiam novas consultas. Não revoga ficheiros anteriormente exportados.
- Postmark existente: remetente EMAIL_FROM_ADDRESS ou geral@paginaum.pt, stream outbound; sem registo dos códigos, endereços, tokens ou respostas nos logs da aplicação. Preview envia códigos apenas ao administrador, nunca a leitores reais.
- O modo anterior só se mantém enquanto AUDIENCIAS_ACCESS_ENABLED não for true; quando activo, as credenciais partilhadas e cookies antigos deixam de funcionar na área de audiência. Não activar sem validar primeiro a entrada da direcção.

## Configuração

AUDIENCIAS_ACCESS_ENABLED=true
AUDIENCIAS_ACCESS_NAMESPACE=individual-preview-162 (preview) ou individual-prod-v3 (produção)

Reutiliza MYSQL_TURSO_DATABASE_URL, MYSQL_TURSO_AUTH_TOKEN e POSTMARK_SERVER_TOKEN existentes, sem copiar ou revelar os respectivos valores. Nenhuma nova subscrição. Testes locais com SQLite e e-mail simulado; testes de integração em preview com tabelas temporárias aleatórias exclusivamente destinadas ao teste, removidas no fim, sem enviar mensagens reais. A API de teste de Postmark verifica o formato. O custo incremental depende dos serviços existentes.

A consulta de dados usa VERCEL_ANALYTICS_* existentes. A preview desta branch não recebe o token de Analytics reservado a outra branch, por isso não deve apresentar dados reais antes de o token de leitura ser autorizado para ela. Nunca copiar tokens através de logs, respostas HTTP ou Git.

## Critérios de aceitação

1. Build, lint e testes no ramo, incluindo o fluxo individual com SQLite e teste da persistência real Turso na preview.
2. Sem configuração, o modo novo falha fechado; acesso directo a /audiencias/dados é negado.
3. Pedir código com o e-mail do administrador na preview; confirmar recepção sem partilhar o código.
4. Testes automatizados: confirmar e-mail de leitor fictício, pedido pendente, notificação simulada, ausência de sessão antes da autorização; verificar aprovação, login, tentativa de administração por leitor, revogação imediata, reaprovação e logout.
5. Validar visualmente o menu no computador e telemóvel. Só então decidir a publicação.
6. Confirmar política de conservação dos pedidos e do histórico de alterações; informar titulares. A actualização da versão não revoga ficheiros anteriormente descarregados.
