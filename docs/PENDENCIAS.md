# Pendências

## Credenciais que faltam
Já cadastradas na Vercel: `DATABASE_URL`, `AUTH_SECRET`, `ANTHROPIC_API_KEY` (IA testada em 07/12/2026), `GOOGLE_AGENDA_*` (teste OK em 07/12/2026), `VAPID_*` e `MUSE_API_TOKEN`.
O e-mail da GTM já é analisado pela Muse (relatórios das 9h e 16h na tela E-mail); a conexão direta do Gmail é opcional.

| Credencial | Para quê | Como obter |
| --- | --- | --- |
| Bucket S3/R2 | PDFs de editais e contratos | Cloudflare R2 |
| `INTER_*` (certificado, chave, client id/secret) | Saldo e extrato (código pronto em `src/lib/conexoes/banco.ts`) | Decidido em 07/12/2026: fica para depois. Após abrir a conta PJ; ver `docs/CONEXOES.md` |
| `GMAIL_*` (opcional) | Só se o painel tiver que ler a caixa sozinho, sem a Muse | Google Cloud + `npm run gmail:autorizar`; ver `docs/CONEXOES.md` |
| `WHATSAPP_*` / `META_APP_SECRET` | WhatsApp Business | App na Meta + usuário do sistema; ver `docs/CONEXOES.md` |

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
- BNDES: a rotina das 6h falhou de 05 a 07/12 com "fetch failed", mas a busca manual pela Vercel funcionou (3 desafios). Agora tenta 3 vezes (espera de 10 s e de 30 s) e grava a causa da falha. Se voltar a falhar, ver a causa na tela de Automação.

## Documentos e certidões
- Os arquivos ficam no Google Drive (o Hub guarda o link). Se quiserem os PDFs dentro do Hub, falta o bucket (R2).
- A certidão municipal de Marilândia não tem link de emissão cadastrado: conferir se a prefeitura emite on-line.
- O link da SEFAZ-ES leva à página de orientações; o endereço direto da emissão não foi confirmado.

## Licitações (PNCP)
- A API de consulta do PNCP leva ~20 s por página e às vezes derruba a conexão (cada pedido tenta 3 vezes). Se a rotina das 6h passar de 300 s ou falhar com frequência, reduzir a janela de 180 dias ou ler o ES em duas rotinas.
- Uma mesma compra às vezes aparece duas vezes no PNCP (dois números de controle com o mesmo objeto). Ficam as duas na lista.
- O PDF do edital vem da lista de arquivos da contratação; quando o órgão publica só ZIP ou DOCX, a análise dá erro e abre o campo para colar o link de um PDF.

## IA
- Testada em produção em 07/12/2026: relatório e plano do lead ≈ R$ 1,83 (Sonnet), escopo de contrato ≈ R$ 0,01 (Haiku), análise do edital FAPES 29/2026 ≈ R$ 4,77 (Sonnet).
- O plano do protótipo sai em duas chamadas (o esquema inteiro passa do limite da saída estruturada da API). Se um campo novo for somado aos esquemas, conferir se a API não volta a recusar ("compiled grammar is too large").
- Editais em ZIP ou DOCX ainda não são lidos pela IA (ver Licitações).

## Segurança (verificação de 07/12/2026)
- Conferido: login com scrypt e bloqueio por tentativas; toda tela, ação e rota pede login ou chave; rotas da Muse, do cron e do WhatsApp recusam sem a chave certa; cabeçalhos de segurança ativos; nenhum segredo no repositório nem no histórico; npm audit sem vulnerabilidades.
- Corrigido: a planilha do contador não deixa mais uma descrição virar fórmula no Excel.
- Feito: a política de scripts (CSP) usa nonce a cada acesso (`src/proxy.ts`); script injetado na página é bloqueado. Estilos em linha continuam liberados (gráficos usam style="").
- Risco baixo: o repositório é público e mostra o e-mail pessoal de quem fez os commits. Para os próximos, usar o e-mail "noreply" do GitHub em `git config user.email`.
- Risco baixo: o download do PDF do edital bloqueia endereços internos pelo nome, mas não confere o IP final. Só sócios logados usam.

## Decisões em aberto
- Logo: fica a do painel (`src/components/layout/logo.tsx`). Logo oficial e imagens de protótipos descartadas por enquanto (decisão de 07/12/2026).
- Catálogo: são os sistemas que a GTM faz. Será mostrado depois num site próprio da GTM, ligado a este painel.
- Com o Neon ligado, ainda usa dados de demonstração só o catálogo de produtos. A tela de Automação mostra as rotinas reais (Muse, busca de editais e usos do Claude) e o que espera um sócio (sugestões de post, campanhas e e-mails urgentes da Muse); as decisões continuam nas telas Posts, Muse e E-mail. Financeiro (lançamentos do painel + Inter quando ligado), editais, documentos, contratos e agenda (Google, quando a credencial existir) já são reais.
- Leads são arquivados (saem do funil e das contas e podem voltar). Lead arquivado tem "Excluir de vez" (pedido do titular, LGPD): apaga ficha, diagnósticos, relatórios da IA e histórico do lead; contratos e projetos ficam sem o vínculo; o custo da IA continua no mês. Eventos da Google Agenda com o nome do lead não são apagados (apagar à mão na agenda).
- Login: além do bloqueio por e-mail, há limite de 20 recusas por IP na mesma janela. Se os três sócios errarem muito na mesma rede, o IP fica bloqueado até a janela passar.
