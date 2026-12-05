# Busca de editais — desenho

Objetivo: achar editais de **fomento, subvenção e aceleração/investimento** em que a GTM possa entrar,
dizer se cada um se encaixa no perfil da empresa e, quando um sócio pedir, entregar um resumo completo
(datas, fases, avaliação, valores, documentos, pontos de atenção) para decidir a inscrição.

Referência de produto: o Munnin Crow (munnincrow.com.br) mostra publicamente uma lista de editais
abertos com filtro por órgão e estado, e uma ficha por edital com prazo, valor, chamadas, resumo,
objetivo e link para o PDF oficial. Usamos só o que ele mostra a qualquer visitante como referência
de funcionalidade. Não copiamos código, dados nem textos dele: buscamos direto nas fontes oficiais.

## Decisões (04/12/2026)
- Fontes iniciais: fomento e inovação (FAPES, FINEP, Sebrae, CNPq, BNDES e programas de aceleração).
  Licitações (PNCP) ficam para depois.
- Tipos: subvenção (dinheiro sem devolução) **e** aceleração com aporte, como o Genesis.
- IA: a busca e o filtro rodam por regras, sem custo. O Claude só lê o edital quando um sócio clica
  em **Analisar** (estimativa de R$ 1 a R$ 3 por edital), passando pela trava de créditos
  (`liberarIa`, nova finalidade `edital`).

## Como funciona
1. **Radar** (rotina diária pela Vercel Cron, `/api/editais/radar`, protegida por segredo):
   cada fonte tem um leitor próprio (`src/lib/editais/fontes/*.ts`) que lê a página oficial de
   chamadas abertas e devolve: órgão, título, link, PDF, prazo, valor (quando houver), UF e texto curto.
   Novos editais entram em `editais` com origem `radar`; os já vistos só atualizam prazo e situação.
2. **Encaixe por regras** (`src/lib/regras/encaixe-edital.ts`, com testes), contra o Perfil GTM
   (Nossa empresa): porte (MEI/ME/EPP), UF/município, CNAE e área, palavras-chave de interesse
   (IA, automação, atendimento, software), exigência de doutor/ICT/CNPJ com tempo mínimo.
   Resultado: **Encaixa**, **Talvez** ou **Não encaixa**, sempre com os motivos em texto.
3. **Análise com IA** (sob pedido): o Claude lê o PDF oficial e devolve, em formato fixo (Zod):
   resumo, objetivo, público, valores e contrapartida, cronograma com fases e datas, critérios de
   avaliação com pesos, documentos exigidos, requisitos eliminatórios marcados contra o perfil
   (Atende / Não atende / Verificar, com página e trecho — sem página citada vira Verificar,
   como já manda `src/lib/regras/editais.ts`) e pontos de atenção.
4. **Telas**: a tela Editais atual vira a lista com filtros (órgão, tipo, encaixe, prazo),
   a ficha mostra o encaixe, a análise e os botões Analisar / Vou me inscrever / Descartar.
   Prazos de editais escolhidos entram na Agenda e no Início.

## Etapas
1. Tabela `editais` no Neon (migração Drizzle), radar com FAPES e FINEP, encaixe por regras, lista e ficha.
2. Demais fontes. Feito: CNPq (página "Abertas para Submissão") e BNDES (desafios CPSI em andamento,
   tipo "Contratação de solução"). Ficaram de fora, sem lista de chamadas abertas que dê para ler
   (ver `docs/PENDENCIAS.md`): Sebrae (editais em PDFs soltos por estado), InovAtiva (o painel mistura
   eventos e itens antigos) e Centelha (o do ES é da FAPES, que o radar já lê). Seleção de gestores de
   fundo do BNDES também fica de fora: não é para empresas.
3. Análise com IA sob pedido e prazos na Agenda. Feito: botão Analisar na ficha (rota `/api/editais/analisar`,
   finalidade "edital", reserva de R$ 3 por análise no teto do mês). O PDF oficial (até 20 MB e 100 páginas,
   só https) vai como documento para a IA; a análise fica na coluna `editais.analise`. Requisitos sem página e
   trecho viram "Verificar". Sem `ANTHROPIC_API_KEY`, o botão monta um exemplo a partir da lista oficial, sem custo.
   "Pôr na Agenda" cria um evento às 9h para o prazo e as etapas do cronograma (Google Agenda, quando ligado).
4. Alertas e licitações. Feito:
   - **PNCP** (`fontes/pncp.ts`, tipo "Licitação"): todas as contratações do ES com propostas abertas
     (API de consulta, 4 páginas por vez) mais a busca nacional com termos estreitos (desenvolvimento de
     software, inteligência artificial, chatbot, automação de atendimento). Entram pregões, dispensas,
     concorrências e credenciamentos; o filtro de tema descarta o que só cita "sistema" (energia,
     impressão, seguro, equipamento). O PNCP leva 1 a 2 minutos: roda só na rotina das 6h (a rota tem
     até 300 s); "Buscar agora" atualiza só as fontes de fomento.
   - **Encaixe de licitação**: órgão do ES, pregão ou dispensa, exclusiva ME/EPP ou até R$ 80 mil contam a
     favor; outro estado, concorrência, valor acima de R$ 1,5 milhão e compra de licença ou equipamento
     (revenda) pedem atenção; inexigibilidade não encaixa. Certidões em dia aparecem sempre como lembrete.
   - **Análise**: sem PDF na lista, a rota pega o edital na lista de arquivos da contratação no PNCP.
   - **Alertas por notificação** (`regras/alertas-editais.ts`, para todos os sócios com notificação ativa):
     edital novo que encaixa (depois de cada busca), prazo dos marcados "Vamos inscrever" a 7, 3 e 1 dia
     (rotina das 6h) e fonte que falhou duas buscas seguidas (avisa uma vez).

5. Documentos e certidões da GTM (Nossa empresa → Documentos, `/empresa/documentos`). Feito:
   - Tabela `documentos_empresa` (migração 0015): tipo, nome, validade, emissão, link do arquivo e observações.
     O arquivo fica no Google Drive da GTM; o Hub guarda só o link.
   - Certidões federal, estadual, municipal, FGTS, trabalhista e de falência, com link oficial para emitir;
     CCMEI, cartão CNPJ, atestados de capacidade técnica e currículos.
   - Aviso no celular 15 e 3 dias antes de uma certidão vencer e no dia seguinte ao vencimento (rotina das 6h);
     certidões vencidas ou vencendo também aparecem no Início e em Nossa empresa.
   - Na ficha do edital analisado, cada documento exigido mostra se a GTM tem, se está vencido ou se falta
     (`regras/documentos.ts`, reconhecimento por palavras do texto do edital).

6. Acompanhamento depois da inscrição. Feito:
   - Situações novas: Em avaliação, Aprovado, Não aprovado e Contratado. Os botões da ficha seguem o caminho
     (`regras/acompanhamento-edital.ts`) e "Voltar" desfaz um passo; o servidor recusa saltos fora do caminho.
   - Coluna `editais.etapas` (quem mudou e quando) e `editais.resultado` (valor pedido/ofertado, aprovado/adjudicado,
     nota, motivo, observações, datas de resultado, recurso e assinatura) — migração 0016.
   - As datas do resultado entram no "Pôr na Agenda". Edital aprovado ou contratado ganha o botão "Criar contrato",
     que abre o cadastro de contrato já preenchido e liga o contrato ao edital.
   - Tela Editais: filtro "Inscritos" e cartão "Resultados da GTM" (ganhos, não aprovados, taxa de sucesso, valor ganho,
     separado em fomento e licitações, e os últimos motivos de reprovação).

## Riscos
- Sites dos órgãos mudam de formato: cada leitor tem teste com página salva e o radar registra falhas
  por fonte, em vez de parar tudo.
- O resumo é apoio, não substitui o edital: a ficha sempre leva ao PDF oficial e às retificações.
