# Audiências do PÁGINA UM

Painel privado em `/audiencias`, com consultas em `/audiencias/dados`.
Consulta o Vercel Web Analytics e cruza as páginas com metadados editoriais.
Não contém números de audiência, tokens ou credenciais no repositório.

## Acesso e configuração

O middleware protege a página e todos os seus descendentes com as credenciais
de administração já existentes. A protecção aplica-se a produção, previews e
desenvolvimento. Na ausência de qualquer credencial, o acesso falha fechado.
O endpoint e a página repetem a verificação no servidor. Os restantes fluxos
de administração não são modificados.

Variáveis privadas do servidor:

| Variável | Utilização |
| --- | --- |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | Autenticação privada existente. Ambas obrigatórias em todos os ambientes que recebam dados reais. |
| `VERCEL_ANALYTICS_TOKEN` | Token Vercel restrito ao projecto. Nunca usar prefixo `NEXT_PUBLIC_` nem colocá-lo no cliente. |
| `VERCEL_ANALYTICS_PROJECT_ID` | Identificador do projecto. Quando ausente, usa o nome `p1-headless-next`. |
| `VERCEL_ANALYTICS_TEAM_ID` | Identificador da equipa que detém o projecto. O código tem a equipa do projecto como valor por defeito. |
| `VERCEL_ANALYTICS_DATA_START` | Data `AAAA-MM-DD` a partir da qual a recolha foi confirmada. Opcional, nunca inferida de valores zero. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Redis existente, usado para conservar a última cópia agregada de cada consulta. Opcional. |
| `NEXT_PUBLIC_WP_URL` | Endereço já existente do WordPress, para os metadados públicos dos artigos. |

O token Vercel só participa numa chamada do servidor para a API oficial.
Não é enviado em props, JSON, CSV, logs ou mensagens de erro. As respostas
privadas enviam `Cache-Control: private, no-store, max-age=0`,
`Vary: Authorization` e `X-Robots-Tag: noindex, nofollow, noarchive`.

## Consulta e filtros

Os parâmetros aceites pelo endpoint são:

| Parâmetro | Valores |
| --- | --- |
| `from`, `to` | Datas inclusivas `AAAA-MM-DD`, em `Europe/Lisbon`. Por defeito, os últimos sete dias completos. |
| `granularity` | `day` ou `hour`. Por hora, até sete dias. Por dia, até 366 dias. |
| `compare` | `true` ou `false`. Comparação com o intervalo anterior de igual número de dias. |
| `country` | Código de país de duas letras, ou vazio. |
| `device` | `desktop`, `mobile`, `tablet`, `other`, ou vazio. |
| `referrer` | Domínio de origem, vazio, ou `direct` para a origem vazia da fonte. |
| `path` | Caminho da página, sem domínio, parâmetros ou fragmento, ou vazio. |
| `pathMode` | `exact` ou `prefix`. |
| `excludeInternal` | `true` ou `false`. Exclui caminhos de administração, audiências, API e recursos internos. |
| `limit` | 25, 50 ou 100 linhas no ranking de páginas. |

As condições são construídas no servidor. Não é aceite uma expressão OData
arbitrária. Os valores são escapados e a expressão respeita o limite de
2.048 caracteres da fonte. O projecto e a equipa nunca vêm do browser.

Autor, rubrica, tipo de conteúdo e pesquisa textual no painel filtram **as
páginas devolvidas no ranking**. Não representam a audiência integral de um
autor ou rubrica. Para consultar uma página fora desse ranking, usar o seu
caminho exacto no filtro global.

## Contagem e limites

- Os totais de visualizações e visitantes vêm de `visits/count`, com datas
  explícitas e os mesmos filtros. Os visitantes nunca são somados entre
  páginas, horas, países ou períodos.
- Os visitantes são uma estimativa segundo o método da Vercel. A identificação
  não corresponde a pessoas únicas reconhecidas ao longo de vários dias.
- A série é recolhida por hora UTC e as **visualizações** são agrupadas em
  dias de Lisboa. Os dias de mudança de hora têm 23 ou 25 horas. A série não
  apresenta visitantes diários, porque somar visitantes horários seria errado.
- Cada pedido horário cobre no máximo 96 horas e pede até 100 linhas. Os
  intervalos inclusivos são contíguos, sem partilhar o milissegundo da fronteira.
  Um intervalo de 366 dias requer até 92 consultas horárias, além de dois
  totais e quatro distribuições.
- Quando o último dia está em curso, o corte coincide com o instante da consulta.
  A comparação parcial usa a mesma duração decorrida em UTC, limitada ao
  intervalo anterior. A comparação de intervalos completos usa dias de
  calendário completos. Uma mudança de hora pode produzir durações diferentes
  nos intervalos completos.
- A fonte limita os rankings a 100 valores e agrupa o excedente em `Others`.
  Esse grupo é preservado em `other`. O painel mostra a truncagem e a cobertura.
  Não existe paginação documentada nem extracção disfarçada de todos os registos.
- As distribuições e a série são reconciliadas com o total de visualizações.
  Uma diferença produz um aviso de incompletude. O total nunca é substituído
  pela soma das linhas recebidas.
- O início da recolha e eventuais datas anteriores são assinalados. Um zero
  anterior à cobertura não prova ausência de leitores.
- A API pode alinhar dados à granularidade pedida. A primeira validação real
  deve confrontar a consulta com o painel Vercel no mesmo período, filtros
  e fuso horário. Não se promete recuperar dados nunca recolhidos.

## Metadados editoriais

As histórias e os projectos do repositório são resolvidos pelos respectivos
registos. Os artigos WordPress são procurados em lotes até 20, com duas
consultas simultâneas e um prazo global de oito segundos. O URI devolvido é
confrontado com o caminho consultado para evitar associar um título errado.
Falhas de metadados conservam o caminho e os números, com aviso visível.
Um mesmo artigo com caminhos distintos continua a aparecer em linhas distintas.

## Cache e conservação

Os resultados têm uma cache interna de cinco minutos. Consultas simultâneas
iguais partilham a mesma recolha. O processo permite até seis consultas novas
por minuto, no máximo quatro pedidos simultâneos à Vercel e um prazo global
de 35 segundos. Estes limites por processo não são um rate limiter distribuído.

Quando o Redis existente está configurado, conserva-se a última resposta
agregada de cada combinação de filtros durante 30 dias, com o prefixo de chave
`audiencias:v1:consulta:`. O token e as credenciais não fazem parte dessa cópia.
O painel indica se a conservação teve sucesso. Uma cópia com mais de cinco
minutos não substitui silenciosamente uma consulta falhada.

**Estas cópias são resultados agregados das consultas efectuadas. Não são um
arquivo completo de eventos, nem garantem conservar o histórico de todas as
páginas.** Não foram criados Drains, uma base nova, subscrições ou tarefas
periódicas. Um arquivo integral exige uma etapa própria com fonte e retenção
definidas.

## Verificação

Executar:

```bash
npx jest src/services/audiencias --runInBand
npx tsc --noEmit
npm run lint
npm run build
```

O lint e o build dependem da configuração já documentada no `AGENTS.md`.
Quando o ambiente local não dispõe da configuração original, o preview Vercel
é a verificação de compilação. Nunca copiar credenciais de produção para o
repositório ou expor dados reais num preview sem autenticação.

Na primeira ligação real, verificar o total de um mês completo contra a Vercel,
um dia isolado, um caminho exacto e o grupo `Others`. Conferir acesso anónimo
à página e ao JSON (401), ausência de configuração (503), filtros inválidos
(400), falta de acesso à fonte e cache privada. Não activar funcionalidades
pagas para efectuar estas verificações.

## Fontes técnicas

- [Consulta de Web Analytics](https://vercel.com/docs/analytics/web-analytics-api)
- [Contagem de visualizações](https://vercel.com/docs/rest-api/web-analytics/counts-page-views)
- [Agregação de visualizações](https://vercel.com/docs/rest-api/web-analytics/aggregates-page-views)
- [Especificação OpenAPI](https://vercel.com/openapi.json)
- [Identificação e privacidade](https://vercel.com/docs/analytics/privacy-policy)
