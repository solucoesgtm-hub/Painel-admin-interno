# Pendências

## Credenciais necessárias (nenhuma foi criada)
| Credencial | Para quê | Como obter |
| --- | --- | --- |
| `DATABASE_URL` / `DATABASE_URL_UNPOOLED` | Dados reais | Projeto no neon.com → Connect (ver `docs/BANCO-NEON.md`) |
| `AUTH_SECRET` | Login dos sócios | `npx auth secret`; depois `npm run db:senha -- email` para cada sócio |
| `ANTHROPIC_API_KEY` | Relatório do lead, análise de editais e escopo dos contratos. Sem ela, tudo funciona com exemplos sem custo; ao cadastrar na Vercel (com `IA_TETO_MENSAL_BRL` e, se quiser, `CLAUDE_MODELO_DIAGNOSTICO`, `CLAUDE_MODELO_EDITAL` e `CLAUDE_MODELO_CONTRATO`), os mesmos botões passam a usar a IA | console.anthropic.com |
| Bucket S3/R2 | PDFs de editais e contratos | Cloudflare R2 |
| `INTER_*` (certificado, chave, client id/secret) | Saldo e extrato (código pronto em `src/lib/conexoes/banco.ts`) | Após abrir a conta PJ; ver `docs/CONEXOES.md` |
| `GMAIL_CLIENT_ID` / `GMAIL_CLIENT_SECRET` / `GMAIL_REFRESH_TOKEN` | Triagem do e-mail e rascunhos | Google Cloud + `npm run gmail:autorizar`; ver `docs/CONEXOES.md` |
| `WHATSAPP_*` / `META_APP_SECRET` | WhatsApp Business | App na Meta + usuário do sistema; ver `docs/CONEXOES.md` |
| `GOOGLE_AGENDA_ID` / `GOOGLE_AGENDA_CREDENCIAIS` | Agenda real da GTM | Conta de serviço no Google Cloud + agenda compartilhada (ver `docs/GOOGLE-AGENDA.md`) |

## Material faltando
- `docs/marca/` com os arquivos da logo — hoje há uma marca provisória em `src/components/layout/logo.tsx`.
- Estudo do sistema e imagens dos protótipos em `docs/` — as telas foram desenhadas a partir da especificação; comparar quando chegarem.

## Próximas telas (a camada de conexão já está pronta)
- Financeiro: guardar o extrato no Neon (hoje é lido do banco com cache de 5 min) e ligar à mão uma entrada do banco a uma mensalidade quando a conciliação automática não acerta (hoje dá para "Marcar como pago", e o mesmo valor no extrato não é contado duas vezes).

## Financeiro
- As mensalidades começam no mês em que o contrato foi cadastrado no painel (ou no início do contrato, se for depois), olhando no máximo 12 meses. Mensalidade de contrato encerrado que ficou em aberto não aparece mais.
- Um lançamento manual e um item do extrato contam como o mesmo dinheiro quando têm o mesmo tipo, o mesmo valor e datas até 3 dias de distância. Dois pagamentos iguais do mesmo cliente na mesma semana podem ser juntados por engano: conferir quando o Inter estiver ligado.
- Lançamentos com data futura (agendados) só entram nas contas quando a data chega.
- Guardar no Neon as mensagens recebidas pelo webhook do WhatsApp e enviar pela caixa de aprovações.

## Busca de editais: fontes sem leitor
- Sebrae: não há lista única de editais abertos; cada estado publica PDFs avulsos. Caminho possível: plataforma Sebrae Startups ou portal Catalisa, se abrirem uma lista legível.
- InovAtiva: o "Painel de Oportunidades" mistura eventos e chamadas antigas, sem prazo. Rever quando abrir um novo ciclo do InovAtiva Brasil.
- Centelha: a lista "Inscrições abertas" da página inicial fica escondida e desatualizada. O Centelha ES sai no edital da FAPES, que já é lido.
- BNDES: a lista de desafios não traz prazo; o encaixe marca "conferir no link".

## Documentos e certidões
- Os arquivos ficam no Google Drive (o Hub guarda o link). Se quiserem os PDFs dentro do Hub, falta o bucket (R2).
- A certidão municipal de Marilândia não tem link de emissão cadastrado: conferir se a prefeitura emite on-line.
- O link da SEFAZ-ES leva à página de orientações; o endereço direto da emissão não foi confirmado.

## Licitações (PNCP)
- A API de consulta do PNCP leva ~20 s por página e às vezes derruba a conexão (cada pedido tenta 3 vezes). Se a rotina das 6h passar de 300 s ou falhar com frequência, reduzir a janela de 180 dias ou ler o ES em duas rotinas.
- Uma mesma compra às vezes aparece duas vezes no PNCP (dois números de controle com o mesmo objeto). Ficam as duas na lista.
- O PDF do edital vem da lista de arquivos da contratação; quando o órgão publica só ZIP ou DOCX, a análise dá erro e abre o campo para colar o link de um PDF.

## Análise de editais com IA
- Na Vercel ainda não há `ANTHROPIC_API_KEY`: o botão Analisar monta só o exemplo sem IA. A leitura real do PDF não foi testada ponta a ponta; testar com um edital da FAPES ao cadastrar a chave.

## Decisões em aberto
- Com o Neon ligado, ainda usam dados de demonstração só o catálogo de produtos e a automação (agentes e aprovações). Financeiro (lançamentos do painel + Inter quando ligado), editais, documentos, contratos e agenda (Google, quando a credencial existir) já são reais.
- Leads não são excluídos: são arquivados (saem do funil e das contas e podem voltar). Se um dia for preciso apagar de vez (pedido do titular dos dados, LGPD), falta a exclusão definitiva.
- Login: além do bloqueio por e-mail, há limite de 20 recusas por IP na mesma janela. Se os três sócios errarem muito na mesma rede, o IP fica bloqueado até a janela passar.
