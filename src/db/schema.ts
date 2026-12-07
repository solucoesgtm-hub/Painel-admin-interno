// Tabelas do GTM Hub: sócios, leads, diagnósticos, histórico, empresa e contratos.
// Para mudar o banco: edite este arquivo, rode `npm run db:gerar` e depois `npm run db:migrar`.
import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  numeric,
  pgTable,
  primaryKey,
  uniqueIndex,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { AnaliseSalva } from "../lib/regras/analise-edital";
import type { EtapaEdital, ResultadoEdital } from "../lib/regras/radar-editais";

export const etapaLead = pgEnum("etapa_lead", [
  "lead",
  "visita",
  "proposta",
  "fechado",
  "em_desenvolvimento",
  "manutencao",
  "perdido",
]);

export const veredito = pgEnum("veredito", ["quente", "morno", "frio"]);
export const complexidade = pgEnum("complexidade", ["baixa", "media", "alta"]);
export const tipoAtor = pgEnum("tipo_ator", ["socio", "agente", "sistema"]);

const criadoEm = timestamp("criado_em", { withTimezone: true }).notNull().defaultNow();
const atualizadoEm = timestamp("atualizado_em", { withTimezone: true })
  .notNull()
  .defaultNow()
  .$onUpdate(() => new Date());

/** Os três sócios. O login só entra se o e-mail estiver nesta tabela. */
export const socios = pgTable("socios", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  nome: text("nome").notNull(),
  area: text("area"),
  /** Hash scrypt da senha (nunca a senha em texto). Definido com `npm run db:senha`. */
  senhaHash: text("senha_hash"),
  senhaDefinidaEm: timestamp("senha_definida_em", { withTimezone: true }),
  /** Última vez que usou o painel (gravado no máximo uma vez por minuto). */
  vistoEm: timestamp("visto_em", { withTimezone: true }),
  /** Foto do avatar: imagem pequena (256 px) em data URL. Servida por /api/avatar/[id]. */
  foto: text("foto"),
  fotoEm: timestamp("foto_em", { withTimezone: true }),
  criadoEm,
});

/** Aparelhos que aceitaram notificações (Web Push). Um sócio pode ter vários (celular, computador). */
export const pushInscricoes = pgTable(
  "push_inscricoes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    socioId: uuid("socio_id")
      .notNull()
      .references(() => socios.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    aparelho: text("aparelho").notNull().default(""),
    criadoEm,
  },
  (t) => [index("push_inscricoes_socio_idx").on(t.socioId)],
);

/** Leads e clientes. Regra do Hub: todo registro tem dono e próximo passo com data. */
export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nome: text("nome").notNull(),
    segmento: text("segmento"),
    cidade: text("cidade"),
    contatoNome: text("contato_nome"),
    contatoTelefone: text("contato_telefone"),
    origem: text("origem"),
    etapa: etapaLead("etapa").notNull().default("lead"),
    donoId: uuid("dono_id")
      .notNull()
      .references(() => socios.id),
    proximoPasso: text("proximo_passo").notNull(),
    proximoPassoData: date("proximo_passo_data").notNull(),
    motivoPerda: text("motivo_perda"),
    /** Proposta combinada com o cliente, em centavos (evita erro de arredondamento). */
    valorImplantacaoCentavos: integer("valor_implantacao_centavos").notNull().default(0),
    mensalidadeCentavos: integer("mensalidade_centavos").notNull().default(0),
    etapaDesde: timestamp("etapa_desde", { withTimezone: true }).notNull().defaultNow(),
    /** Lead arquivado: sai do funil e das contas, mas continua com a ficha e o histórico. */
    arquivadoEm: timestamp("arquivado_em", { withTimezone: true }),
    criadoEm,
    atualizadoEm,
  },
  (t) => [index("leads_etapa_idx").on(t.etapa), index("leads_dono_idx").on(t.donoId)],
);

/** Diagnóstico de visita. As respostas do checklist ficam em JSON. */
export const diagnosticos = pgTable(
  "diagnosticos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    respostas: jsonb("respostas").$type<Record<string, unknown>>().notNull(),
    pontuacao: integer("pontuacao").notNull(),
    veredito: veredito("veredito").notNull(),
    complexidade: complexidade("complexidade"),
    resumo: text("resumo"),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => socios.id),
    criadoEm,
  },
  (t) => [index("diagnosticos_lead_idx").on(t.leadId)],
);

export const situacaoGeracao = pgEnum("situacao_geracao", ["ok", "erro"]);

/**
 * Relatório e plano de protótipo gerados pela IA a partir de um diagnóstico.
 * Toda chamada fica registrada (inclusive as que falharam), com tokens e custo estimado,
 * para somar o gasto do mês contra o teto IA_TETO_MENSAL_BRL.
 */
export const planosIa = pgTable(
  "planos_ia",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id")
      .notNull()
      .references(() => leads.id, { onDelete: "cascade" }),
    diagnosticoId: uuid("diagnostico_id").references(() => diagnosticos.id, { onDelete: "set null" }),
    situacao: situacaoGeracao("situacao").notNull().default("ok"),
    /** Resposta validada (relatório, plano e código). Vazio quando a geração falhou. */
    conteudo: jsonb("conteudo").$type<Record<string, unknown>>(),
    erro: text("erro"),
    modelo: text("modelo").notNull(),
    tokensEntrada: integer("tokens_entrada").notNull().default(0),
    tokensSaida: integer("tokens_saida").notNull().default(0),
    tokensCacheLeitura: integer("tokens_cache_leitura").notNull().default(0),
    tokensCacheEscrita: integer("tokens_cache_escrita").notNull().default(0),
    /** Custo estimado em centavos de real. */
    custoCentavos: integer("custo_centavos").notNull().default(0),
    criadoPor: uuid("criado_por")
      .notNull()
      .references(() => socios.id),
    criadoEm,
  },
  (t) => [index("planos_ia_lead_idx").on(t.leadId, t.criadoEm), index("planos_ia_criado_idx").on(t.criadoEm)],
);

/** Histórico: quem fez o quê e quando. Nunca é editado nem apagado pelo sistema. */
export const historico = pgTable(
  "historico",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    atorTipo: tipoAtor("ator_tipo").notNull(),
    atorId: uuid("ator_id"),
    acao: text("acao").notNull(),
    entidade: text("entidade").notNull(),
    entidadeId: uuid("entidade_id"),
    detalhes: jsonb("detalhes").$type<Record<string, unknown>>(),
    criadoEm,
  },
  (t) => [
    index("historico_entidade_idx").on(t.entidade, t.entidadeId),
    index("historico_criado_idx").on(t.criadoEm),
  ],
);

/** Dados cadastrais da GTM ("Nossa empresa"). Uma única linha, id "gtm". */
export const empresa = pgTable("empresa", {
  id: text("id").primaryKey().default("gtm"),
  razaoSocial: text("razao_social").notNull().default(""),
  nomeFantasia: text("nome_fantasia").notNull().default(""),
  cnpj: text("cnpj").notNull().default(""),
  email: text("email").notNull().default(""),
  telefone: text("telefone").notNull().default(""),
  endereco: text("endereco").notNull().default(""),
  municipio: text("municipio").notNull().default(""),
  site: text("site").notNull().default(""),
  chavePix: text("chave_pix").notNull().default(""),
  abertura: date("abertura"),
  instagram: text("instagram").notNull().default(""),
  cep: text("cep").notNull().default(""),
  titular: text("titular").notNull().default(""),
  atividadePrincipal: text("atividade_principal").notNull().default(""),
  atividadesSecundarias: text("atividades_secundarias").notNull().default(""),
  capitalSocial: text("capital_social").notNull().default(""),
  atualizadoPor: uuid("atualizado_por").references(() => socios.id),
  atualizadoEm,
});

export const situacaoContrato = pgEnum("situacao_contrato", ["aguardando", "vigente", "encerrado"]);

/** Contratos com clientes: vigência, valores e situação. Renovação é calculada pela data de fim. */
export const contratos = pgTable(
  "contratos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    cliente: text("cliente").notNull(),
    produto: text("produto").notNull(),
    inicio: date("inicio").notNull(),
    fim: date("fim").notNull(),
    valorMensalCentavos: integer("valor_mensal_centavos").notNull().default(0),
    valorImplantacaoCentavos: integer("valor_implantacao_centavos").notNull().default(0),
    situacao: situacaoContrato("situacao").notNull().default("aguardando"),
    observacoes: text("observacoes").notNull().default(""),
    /** Documento gerado pelo modelo (Markdown) e os campos usados para gerá-lo. */
    documento: text("documento").notNull().default(""),
    documentoDados: jsonb("documento_dados").$type<Record<string, unknown>>(),
    documentoEm: timestamp("documento_em", { withTimezone: true }),
    criadoPor: uuid("criado_por").references(() => socios.id),
    criadoEm,
    atualizadoEm,
  },
  (t) => [index("contratos_fim_idx").on(t.fim), index("contratos_lead_idx").on(t.leadId)],
);

/** Chat interno dos sócios. Mensagem apagada mantém a linha (apagadaEm) e perde o texto. */
export const mensagens = pgTable(
  "mensagens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    autorId: uuid("autor_id")
      .notNull()
      .references(() => socios.id),
    texto: text("texto").notNull(),
    apagadaEm: timestamp("apagada_em", { withTimezone: true }),
    criadoEm,
  },
  (t) => [index("mensagens_criado_idx").on(t.criadoEm)],
);

/** Até quando cada sócio leu o chat (para o contador de não lidas). */
export const chatLeituras = pgTable("chat_leituras", {
  socioId: uuid("socio_id")
    .primaryKey()
    .references(() => socios.id, { onDelete: "cascade" }),
  lidoAte: timestamp("lido_ate", { withTimezone: true }).notNull().defaultNow(),
});

/** Tentativas de login recusadas, para bloquear por um tempo depois de várias seguidas. */
export const loginTentativas = pgTable(
  "login_tentativas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** E-mail tentado (minúsculo) ou "ip:<endereço>". */
    chave: text("chave").notNull(),
    criadoEm,
  },
  (t) => [index("login_tentativas_chave_idx").on(t.chave, t.criadoEm)],
);

export const situacaoProjeto = pgEnum("situacao_projeto", ["planejado", "em_andamento", "em_teste", "entregue", "pausado"]);

/** Projetos: um por entrega, ligado a um cliente (e, se houver, ao lead no funil). */
export const projetos = pgTable(
  "projetos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    nome: text("nome").notNull(),
    cliente: text("cliente").notNull(),
    leadId: uuid("lead_id").references(() => leads.id, { onDelete: "set null" }),
    situacao: situacaoProjeto("situacao").notNull().default("planejado"),
    donoId: uuid("dono_id").references(() => socios.id, { onDelete: "set null" }),
    prazo: date("prazo").notNull(),
    repositorio: text("repositorio").notNull().default(""),
    descricao: text("descricao").notNull().default(""),
    criadoPor: uuid("criado_por").references(() => socios.id),
    criadoEm,
    atualizadoEm,
  },
  (t) => [index("projetos_prazo_idx").on(t.prazo), index("projetos_lead_idx").on(t.leadId)],
);

export const tipoLembrete = pgEnum("tipo_lembrete", ["lembrete", "tarefa"]);

/**
 * Lembretes e tarefas (checklist). Podem estar ligados a um projeto (somem com ele),
 * a um assunto livre (ex.: "Financeiro", "Marketing") ou a nada.
 */
export const lembretes = pgTable(
  "lembretes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projetoId: uuid("projeto_id").references(() => projetos.id, { onDelete: "cascade" }),
    tipo: tipoLembrete("tipo").notNull().default("lembrete"),
    assunto: text("assunto"),
    prazo: date("prazo"),
    responsavelId: uuid("responsavel_id").references(() => socios.id, { onDelete: "set null" }),
    texto: text("texto").notNull(),
    feito: boolean("feito").notNull().default(false),
    feitoEm: timestamp("feito_em", { withTimezone: true }),
    feitoPor: uuid("feito_por").references(() => socios.id, { onDelete: "set null" }),
    criadoPor: uuid("criado_por").references(() => socios.id, { onDelete: "set null" }),
    criadoEm,
  },
  (t) => [index("lembretes_projeto_idx").on(t.projetoId, t.criadoEm), index("lembretes_prazo_idx").on(t.feito, t.prazo)],
);

export const situacaoIdeia = pgEnum("situacao_ideia", ["aberta", "finalizada"]);
export const marcadorIdeia = pgEnum("marcador_ideia", ["gostei", "pode_melhorar", "genial", "nao_curti"]);

/** Mural de ideias dos sócios. Excluir apaga a ideia e os marcadores (cascade). */
export const ideias = pgTable(
  "ideias",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    autorId: uuid("autor_id").references(() => socios.id, { onDelete: "set null" }),
    titulo: text("titulo").notNull(),
    texto: text("texto").notNull().default(""),
    situacao: situacaoIdeia("situacao").notNull().default("aberta"),
    finalizadaEm: timestamp("finalizada_em", { withTimezone: true }),
    finalizadaPor: uuid("finalizada_por").references(() => socios.id, { onDelete: "set null" }),
    criadoEm,
  },
  (t) => [index("ideias_criado_idx").on(t.criadoEm)],
);

/** A opinião de cada sócio sobre uma ideia: um marcador por sócio (trocar substitui). */
export const ideiasMarcadores = pgTable(
  "ideias_marcadores",
  {
    ideiaId: uuid("ideia_id")
      .notNull()
      .references(() => ideias.id, { onDelete: "cascade" }),
    socioId: uuid("socio_id")
      .notNull()
      .references(() => socios.id, { onDelete: "cascade" }),
    marcador: marcadorIdeia("marcador").notNull(),
    criadoEm,
  },
  (t) => [primaryKey({ columns: [t.ideiaId, t.socioId] })],
);

/**
 * Editais encontrados pelo radar (FAPES, FINEP…). O encaixe com o perfil da GTM é calculado na leitura,
 * para acompanhar mudanças no cadastro da empresa. A situação é a decisão dos sócios.
 */
export const editais = pgTable(
  "editais",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fonte: text("fonte").notNull(),
    chaveFonte: text("chave_fonte").notNull(),
    orgao: text("orgao").notNull(),
    titulo: text("titulo").notNull(),
    resumo: text("resumo").notNull().default(""),
    link: text("link").notNull(),
    pdfUrl: text("pdf_url"),
    tipo: text("tipo").notNull().default("outro"),
    publico: jsonb("publico").$type<string[]>().notNull().default([]),
    uf: text("uf"),
    tema: text("tema"),
    prazo: timestamp("prazo", { withTimezone: true }),
    valor: numeric("valor", { precision: 16, scale: 2, mode: "number" }),
    valorRotulo: text("valor_rotulo"),
    aberto: boolean("aberto").notNull().default(true),
    situacao: text("situacao").notNull().default("nova"),
    situacaoPor: uuid("situacao_por").references(() => socios.id, { onDelete: "set null" }),
    situacaoEm: timestamp("situacao_em", { withTimezone: true }),
    vistoEm: timestamp("visto_em", { withTimezone: true }).notNull().defaultNow(),
    /** Análise completa (IA ou exemplo), pedida por um sócio: AnaliseSalva sem o conteúdo de busca. */
    analise: jsonb("analise").$type<AnaliseSalva>(),
    analiseEm: timestamp("analise_em", { withTimezone: true }),
    /** Quando os prazos foram para a Agenda (evita lançar duas vezes). */
    agendaEm: timestamp("agenda_em", { withTimezone: true }),
    /** Caminho das situações (quem mudou e quando). */
    etapas: jsonb("etapas").$type<EtapaEdital[]>().notNull().default([]),
    /** Resultado depois da inscrição: valores, nota, motivo, datas e contrato criado. */
    resultado: jsonb("resultado").$type<ResultadoEdital>(),
    criadoEm,
  },
  (t) => [uniqueIndex("editais_fonte_chave_idx").on(t.fonte, t.chaveFonte), index("editais_prazo_idx").on(t.prazo)],
);

/** Cada execução do radar, por fonte: quantos achou, quantos novos e o erro, se houve. */
export const radarExecucoes = pgTable(
  "radar_execucoes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fonte: text("fonte").notNull(),
    ok: boolean("ok").notNull(),
    encontrados: integer("encontrados").notNull().default(0),
    novos: integer("novos").notNull().default(0),
    erro: text("erro"),
    criadoEm,
  },
  (t) => [index("radar_execucoes_criado_idx").on(t.criadoEm)],
);

/** Documentos da GTM para editais e licitações (certidões com validade, CCMEI, atestados). O arquivo fica no link. */
export const documentosEmpresa = pgTable(
  "documentos_empresa",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tipo: text("tipo").notNull(),
    nome: text("nome").notNull(),
    validade: date("validade"),
    emitidoEm: date("emitido_em"),
    link: text("link").notNull().default(""),
    observacoes: text("observacoes").notNull().default(""),
    atualizadoPor: uuid("atualizado_por").references(() => socios.id),
    criadoEm,
    atualizadoEm,
  },
  (t) => [index("documentos_empresa_validade_idx").on(t.validade)],
);

/** Entradas e saídas lançadas à mão no financeiro (e as baixas de mensalidade). Valores em centavos. */
export const lancamentos = pgTable(
  "lancamentos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tipo: text("tipo").notNull(),
    valorCentavos: integer("valor_centavos").notNull(),
    data: date("data").notNull(),
    descricao: text("descricao").notNull(),
    categoria: text("categoria").notNull(),
    contratoId: uuid("contrato_id").references(() => contratos.id, { onDelete: "set null" }),
    cliente: text("cliente").notNull().default(""),
    /** Mês da mensalidade paga (AAAA-MM). Um pagamento por contrato e mês. */
    mensalidade: text("mensalidade"),
    comprovante: text("comprovante").notNull().default(""),
    observacoes: text("observacoes").notNull().default(""),
    criadoPor: uuid("criado_por").references(() => socios.id),
    criadoEm,
    atualizadoEm,
  },
  (t) => [index("lancamentos_data_idx").on(t.data), uniqueIndex("lancamentos_mensalidade_idx").on(t.contratoId, t.mensalidade)],
);

export const leadsRelacoes = relations(leads, ({ one, many }) => ({
  dono: one(socios, { fields: [leads.donoId], references: [socios.id] }),
  diagnosticos: many(diagnosticos),
}));

export const diagnosticosRelacoes = relations(diagnosticos, ({ one }) => ({
  lead: one(leads, { fields: [diagnosticos.leadId], references: [leads.id] }),
  autor: one(socios, { fields: [diagnosticos.criadoPor], references: [socios.id] }),
}));

export type Socio = typeof socios.$inferSelect;
export type Lead = typeof leads.$inferSelect;
export type NovoLead = typeof leads.$inferInsert;
export type Diagnostico = typeof diagnosticos.$inferSelect;
export type NovoDiagnostico = typeof diagnosticos.$inferInsert;
export type PlanoIa = typeof planosIa.$inferSelect;
export type NovoPlanoIa = typeof planosIa.$inferInsert;
export type Etapa =(typeof etapaLead.enumValues)[number];
