# Audiência — acessos individuais (proposta; não publicada)

- /audiencia é um endereço de entrada; /audiencias/entrar apresenta a autenticação e os pedidos.
- /audiencias/administracao está reservada a pavieira@paginaum.pt, autenticado por código entregue ao próprio endereço. Nenhum outro utilizador é administrador.
- Novo endereço: confirmação do e-mail por código de 12 caracteres, pedido pendente, notificação ao administrador. Aprovação/revogação no painel, nunca por simples clique num e-mail. A aprovação envia aviso ao leitor; o próximo código permite entrar.
- Redis dedicado guarda estado persistente, digest de códigos de utilização única, sessões opacas com validade de 8 horas e registo das últimas 1000 alterações. Cada consulta valida a autorização e a geração actual. Revogar e voltar a autorizar não reactiva sessões antigas. Falhas do armazenamento bloqueiam novas consultas. Não revoga ficheiros anteriormente exportados.
- O modo anterior só se mantém enquanto AUDIENCIAS_ACCESS_ENABLED não for true; quando activo, as credenciais partilhadas e cookies antigos deixam de funcionar na área de audiência. Não activar sem validar primeiro a entrada da direcção.
- Sem tokens no browser nem no Git. As credenciais abaixo devem ser inseridas como segredos no ambiente da Vercel. Em preview usar Redis e chave de e-mail de teste, namespace único; não testar com dados reais nem enviar e-mails a leitores reais.

## Configuração da preview

AUDIENCIAS_ACCESS_ENABLED=true
AUDIENCIAS_ACCESS_REDIS_URL=<URL HTTPS REST de Redis dedicado>
AUDIENCIAS_ACCESS_REDIS_TOKEN=<token REST com escrita>
AUDIENCIAS_ACCESS_NAMESPACE=<identificador único do ambiente>
AUDIENCIAS_ACCESS_MAIL_KEY=<chave de envio Resend>
AUDIENCIAS_ACCESS_MAIL_FROM=<remetente num domínio verificado no Resend>

O endereço de administrador é o solicitado, pavieira@paginaum.pt. As notificações e a sessão usam o servidor; Resend requer remetente/domínio autorizado. O serviço de estatísticas continua com as suas variáveis VERCEL_ANALYTICS_* existentes. Não modificar essas variáveis na preview. Não activar ou publicar sem autorizar a equipa Vercel, validar a caixa de e-mail, o Redis e os custos/quota do serviço de envio. O modo novo não deve ser desactivado depois de activado sem procedimento de incidente, pois voltaria ao modo legado.

## Critérios de aceitação antes da publicação

1. Build, lint e testes existentes no ramo.
2. Sem configuração, o modo novo falha fechado; acesso directo a /audiencias/dados é negado.
3. Pedir código com e-mail de teste; código inválido, expirado, reutilizado e tentativas em excesso são recusados.
4. Confirmar e-mail; verificar recepção de notificação na caixa de direcção, estado pendente e ausência de sessão antes da autorização.
5. Administrador entra pelo próprio e-mail. Outro endereço nunca pode listar pedidos ou alterar permissões (incluindo POST directo). Confirmar origem e cookies.
6. Aprovar; entrar com novo código; consultar estatísticas e exportação existentes. Confirmar que apenas utilizadores autorizados recebem dados.
7. Revogar enquanto leitor está ligado; o pedido seguinte deve ser negado. Reautorizar; cookie antigo continua inválido.
8. Testar saída, falha Redis e falha do serviço de e-mail. Verificar noindex/no-store, dados e credenciais ausentes dos logs e dos bundles públicos.
9. Validar visualmente o menu no computador e telemóvel. Só então decidir a publicação.

O Redis deve ter persistência, backups, acesso restrito, e regras de retenção dos pedidos e do histórico de alterações; a política editorial de conservação e o aviso de privacidade deverão ser aprovados antes de activar. Nenhuma despesa nova foi autorizada.
