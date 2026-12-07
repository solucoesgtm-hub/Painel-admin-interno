// Ponto único de acesso a dados do painel. Só roda no servidor.
// Com DATABASE_URL definida, leads e histórico vêm do Neon (src/db).
// Sem ela, o Hub roda em modo demonstração com dados fictícios em memória.
import "server-only";
import { cache } from "react";
import { CONTRATOS, DOCUMENTOS_DEMO, LANCAMENTOS_DEMO, EDITAIS_DEMO, EXECUCOES_DEMO, MUSE_DEMO, POSTS_DEMO, PROJETOS, EMPRESA_DEMO, EVENTOS, HISTORICO_INICIAL, MENSAGENS_DEMO, LEADS_INICIAIS, SOCIOS, type Evento, type EventoHistorico, type Lead, type Socio } from "./demo/dados";
import type { DadosEvento } from "./regras/agenda";
import { MINUTOS_PARA_APAGAR, podeApagar, type Mensagem } from "./regras/chat";
import { EMPRESA_VAZIA, type ContratoCliente, type DadosContrato, type DadosEmpresa } from "./regras/empresa";
import { nomeEtapa, type DadosEditarLead, type DadosNovoLead, type EtapaId } from "./regras/funil";
import { inicioDoMes, type ConteudoPlanoIA, type PlanoIASalvo } from "./regras/ia";
import type { DadosItem, Lembrete } from "./regras/lembretes";
import type { Ideia, Marcador } from "./regras/ideias";
import type { DadosAprovarPost, EdicaoMuse, Post, RelatorioMuse, TipoMuse, TurnoMuse } from "./regras/muse";
import type { AnaliseSalva } from "./regras/analise-edital";
import type { DadosDocumento, DocumentoEmpresa } from "./regras/documentos";
import type { DadosLancamento, LancamentoManual } from "./regras/lancamentos";
import { registrarEtapa } from "./regras/acompanhamento-edital";
import { NOME_SITUACAO_EDITAL, type EditalEncontrado, type EditalRadar, type ExecucaoRadar, type FonteEdital, type ResultadoEdital, type SituacaoEdital } from "./regras/radar-editais";
import { NOME_SITUACAO_PROJETO, type DadosProjeto, type ProjetoSalvo } from "./regras/projetos";
import {
  calcularPontuacao,
  complexidade,
  contarIntegracoes,
  veredito,
  type DadosDiagnostico,
  type Veredito,
} from "./regras/pontuacao";

export const modoDemo = !process.env.DATABASE_URL;

export type DiagnosticoSalvo = {
  id: string;
  leadId: string;
  pontuacao: number;
  veredito: Veredito;
  complexidade: "baixa" | "media" | "alta" | null;
  autor: string;
  criadoEm: string;
};

type InscricaoPushMemoria = { socioId: string; endpoint: string; p256dh: string; auth: string };
type Memoria = {
  leads: Lead[];
  historico: EventoHistorico[];
  diagnosticos: (DiagnosticoSalvo & { respostas?: Record<string, unknown> })[];
  planosIa: PlanoIASalvo[];
  empresa: DadosEmpresa;
  contratos: ContratoCliente[];
  eventos: Evento[];
  mensagens: Mensagem[];
  leituras: Record<string, string>;
  apagadasEm: Record<string, string>;
  vistos: Record<string, string>;
  inscricoes?: (InscricaoPushMemoria)[];
  usoIa?: { finalidade: string; custoBRL: number; em: string }[];
  lembretes?: Lembrete[];
  projetos?: ProjetoSalvo[];
  fotos?: Record<string, { foto: string; em: string }>;
  ideias?: Ideia[];
  muse?: RelatorioMuse[];
  posts?: Post[];
  sugestoesDecididas?: string[];
  editais?: EditalRadar[];
  execucoesRadar?: ExecucaoRadar[];
  documentos?: DocumentoEmpresa[];
  lancamentos?: LancamentoManual[];
};
const g = globalThis as unknown as { __gtmMemoria?: Memoria };
function memoria(): Memoria {
  g.__gtmMemoria ??= {
    leads: structuredClone(LEADS_INICIAIS),
    historico: structuredClone(HISTORICO_INICIAL),
  } as Memoria;
  // Completa campos que não existiam numa memória criada por versão anterior (servidor de desenvolvimento).
  const m = g.__gtmMemoria;
  m.diagnosticos ??= [];
  m.planosIa ??= [];
  m.empresa ??= { ...EMPRESA_DEMO };
  m.contratos ??= CONTRATOS.map((c) => ({
    id: c.id,
    leadId: null,
    cliente: c.cliente,
    produto: c.produto,
    inicio: c.inicio,
    fim: c.fim,
    valorMensal: c.valorMensal,
    valorImplantacao: 0,
    situacao: c.assinado ? "vigente" : "aguardando",
    observacoes: "",
    // Cadastrados há 40 dias: as mensalidades da demonstração começam aí.
    criadoEm: new Date(Date.now() - 40 * 86_400_000).toISOString(),
  }));
  m.eventos ??= structuredClone(EVENTOS);
  m.muse ??= structuredClone(MUSE_DEMO);
  m.posts ??= structuredClone(POSTS_DEMO);
  m.sugestoesDecididas ??= [];
  m.ideias ??= [
    {
      id: "id-demo-1",
      autorId: "s-thalis",
      titulo: "Pacote para pet shops (exemplo)",
      texto: "Atendente no WhatsApp com agenda de banho e tosa e lembrete de vacina. Muitos pet shops da região ainda marcam tudo por telefone.",
      situacao: "aberta",
      criadoEm: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      finalizadaEm: null,
      finalizadaPor: null,
      marcadores: [{ socioId: "s-mateus", marcador: "genial" }],
    },
    {
      id: "id-demo-2",
      autorId: "s-mateus",
      titulo: "Vídeo curto mostrando o atendente (exemplo)",
      texto: "Gravar um vídeo de 30 segundos com o atendente respondendo um cliente de verdade, para usar nas visitas.",
      situacao: "aberta",
      criadoEm: new Date(Date.now() - 5 * 86_400_000).toISOString(),
      finalizadaEm: null,
      finalizadaPor: null,
      marcadores: [{ socioId: "s-thalis", marcador: "pode_melhorar" }],
    },
  ];
  m.projetos ??= PROJETOS.map((p) => ({
    id: p.id,
    nome: p.nome,
    cliente: p.cliente,
    leadId: null,
    situacao: p.situacao,
    donoId: p.donoId,
    prazo: p.prazo,
    repositorio: p.repositorio,
    descricao: "",
  }));
  m.mensagens ??= structuredClone(MENSAGENS_DEMO);
  m.leituras ??= {};
  m.apagadasEm ??= {};
  // Demonstração: Thalis aparece online e Mateus visto há algumas horas.
  m.vistos ??= {
    "s-thalis": new Date(Date.now() - 60_000).toISOString(),
    "s-mateus": new Date(Date.now() - 3 * 60 * 60_000).toISOString(),
  };
  return m;
}

async function neon() {
  const consultas = await import("@/db/consultas/leads");
  return consultas;
}

const CORES_SOCIOS = ["#3f6fd8", "#eb6834", "#1baf7a", "#eda100"];

/** Sócios: tabela `socios` do Neon (ordem de cadastro) ou a lista fictícia da demonstração. */
/** Leitura repetida na mesma requisição (layout + página) sai da memória: uma consulta só. */
export const listarSocios = cache(_listarSocios);
async function _listarSocios(): Promise<Socio[]> {
  if (modoDemo) return SOCIOS.map((s) => ({ ...s, vistoEm: memoria().vistos[s.id] ?? null, fotoEm: memoria().fotos?.[s.id]?.em ?? null }));
  const [{ db }, { socios }, { asc }] = await Promise.all([import("@/db"), import("@/db/schema"), import("drizzle-orm")]);
  const linhas = await db
    .select({ id: socios.id, nome: socios.nome, email: socios.email, area: socios.area, vistoEm: socios.vistoEm, fotoEm: socios.fotoEm })
    .from(socios)
    .orderBy(asc(socios.criadoEm), asc(socios.nome));
  return linhas.map((s, i) => ({
    id: s.id,
    nome: s.nome,
    email: s.email,
    area: s.area ?? "Sócio",
    foco: s.area ?? "",
    cor: CORES_SOCIOS[i % CORES_SOCIOS.length]!,
    vistoEm: s.vistoEm?.toISOString() ?? null,
    fotoEm: s.fotoEm?.toISOString() ?? null,
  }));
}

/** Foto do avatar de um sócio (data URL) ou null. Só o servidor lê; a tela usa /api/avatar/[id]. */
export async function lerFotoSocio(id: string): Promise<string | null> {
  if (modoDemo) return memoria().fotos?.[id]?.foto ?? null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [{ db }, { socios }, { eq }] = await Promise.all([import("@/db"), import("@/db/schema"), import("drizzle-orm")]);
  const [l] = await db.select({ foto: socios.foto }).from(socios).where(eq(socios.id, id));
  return l?.foto ?? null;
}

/** Troca (ou remove, com null) a foto do próprio sócio. Fica no histórico. */
export async function salvarFotoSocio(socio: { id: string; nome: string }, foto: string | null) {
  if (modoDemo) {
    const m = memoria();
    m.fotos ??= {};
    if (foto) m.fotos[socio.id] = { foto, em: new Date().toISOString() };
    else delete m.fotos[socio.id];
    registrar(socio.nome, "editou", "socio", foto ? "Foto do perfil atualizada" : "Foto do perfil removida");
    return;
  }
  const [{ db }, { socios, historico }, { eq }] = await Promise.all([import("@/db"), import("@/db/schema"), import("drizzle-orm")]);
  await db.batch([
    db.update(socios).set({ foto, fotoEm: foto ? new Date() : null }).where(eq(socios.id, socio.id)),
    db.insert(historico).values({ atorTipo: "socio", atorId: socio.id, acao: "editou", entidade: "socio", entidadeId: socio.id, detalhes: { nome: foto ? "Foto do perfil atualizada" : "Foto do perfil removida" } }),
  ]);
}

/** Marca que o sócio usou o painel agora ("visto por último"). Quem chama limita a uma vez por minuto. */
export async function registrarVisto(socioId: string) {
  if (modoDemo) {
    memoria().vistos[socioId] = new Date().toISOString();
    return;
  }
  const [{ db }, { socios }, { eq }] = await Promise.all([import("@/db"), import("@/db/schema"), import("drizzle-orm")]);
  await db.update(socios).set({ vistoEm: new Date() }).where(eq(socios.id, socioId));
}

/** Leitura repetida na mesma requisição (layout + página) sai da memória: uma consulta só. */
const todosOsLeads = cache(_listarLeads);
/** Leads do funil (sem os arquivados). */
export const listarLeads = cache(async () => (await todosOsLeads()).filter((l) => !l.arquivadoEm));
/** Leads arquivados, os mais recentes primeiro. */
export async function listarLeadsArquivados() {
  return (await todosOsLeads()).filter((l) => l.arquivadoEm).sort((a, b) => b.arquivadoEm!.localeCompare(a.arquivadoEm!));
}
async function _listarLeads(): Promise<Lead[]> {
  if (modoDemo) return memoria().leads;
  const { listarFunil } = await neon();
  const linhas = await listarFunil();
  return linhas.map((l) => ({
    id: l.id,
    nome: l.nome,
    segmento: l.segmento ?? "",
    cidade: l.cidade ?? "",
    contatoNome: l.contatoNome ?? "",
    contatoTelefone: l.contatoTelefone ?? "",
    origem: l.origem ?? "",
    etapa: l.etapa,
    donoId: l.donoId,
    proximoPasso: l.proximoPasso,
    proximoPassoData: l.proximoPassoData,
    motivoPerda: l.motivoPerda,
    etapaDesde: l.etapaDesde.toISOString(),
    criadoEm: l.criadoEm.toISOString(),
    pontuacao: l.diagnosticos[0]?.pontuacao ?? null,
    veredito: l.diagnosticos[0]?.veredito ?? null,
    valorImplantacao: l.valorImplantacaoCentavos / 100,
    mensalidade: l.mensalidadeCentavos / 100,
    arquivadoEm: l.arquivadoEm?.toISOString() ?? null,
  }));
}

/** Busca também entre os arquivados (a ficha continua acessível). */
export async function buscarLead(id: string) {
  const todos = await todosOsLeads();
  return todos.find((l) => l.id === id) ?? null;
}

function registrar(socioNome: string, acao: EventoHistorico["acao"], entidade: string, descricao: string) {
  memoria().historico.unshift({
    id: crypto.randomUUID(),
    ator: { tipo: "socio", nome: socioNome },
    acao,
    entidade,
    descricao,
    em: new Date().toISOString(),
  });
}

/** Cria o lead e registra no histórico no mesmo lote. */
export async function criarLead(dados: DadosNovoLead, socio: { id: string; nome: string }) {
  if (!modoDemo) {
    const { criarLead } = await neon();
    return criarLead({ ...dados, etapa: "lead" }, socio.id);
  }
  const agora = new Date().toISOString();
  const novo: Lead = {
    id: crypto.randomUUID(),
    nome: dados.nome,
    segmento: dados.segmento ?? "",
    cidade: dados.cidade ?? "",
    contatoNome: dados.contatoNome ?? "",
    contatoTelefone: dados.contatoTelefone ?? "",
    origem: dados.origem ?? "",
    etapa: "lead",
    donoId: dados.donoId,
    proximoPasso: dados.proximoPasso,
    proximoPassoData: dados.proximoPassoData,
    motivoPerda: null,
    etapaDesde: agora,
    criadoEm: agora,
    pontuacao: null,
    veredito: null,
    valorImplantacao: 0,
    mensalidade: 0,
  };
  memoria().leads.unshift(novo);
  registrar(socio.nome, "criou", "lead", dados.nome);
  return novo.id;
}

export async function moverLead(leadId: string, etapa: EtapaId, socio: { id: string; nome: string }, motivoPerda?: string) {
  const lead = await buscarLead(leadId);
  if (!lead) throw new Error("Lead não encontrado.");
  if (!modoDemo) {
    const { moverEtapa } = await neon();
    return moverEtapa(leadId, etapa, socio.id, {
      proximoPasso: lead.proximoPasso,
      proximoPassoData: lead.proximoPassoData,
      motivoPerda,
    });
  }
  lead.etapa = etapa;
  lead.etapaDesde = new Date().toISOString();
  lead.motivoPerda = etapa === "perdido" ? (motivoPerda ?? null) : null;
  registrar(
    socio.nome,
    "moveu_etapa",
    "lead",
    `${lead.nome} → ${nomeEtapa(etapa)}${motivoPerda && etapa === "perdido" ? ` (${motivoPerda})` : ""}`,
  );
}

/** Arquiva (tira do funil e das contas) ou devolve o lead ao funil. Fica no histórico. */
export async function arquivarLead(leadId: string, arquivar: boolean, socio: { id: string; nome: string }) {
  const lead = await buscarLead(leadId);
  if (!lead) throw new Error("Lead não encontrado.");
  if (!modoDemo) {
    const { arquivarLead } = await neon();
    return arquivarLead(leadId, arquivar, socio.id, lead.nome);
  }
  lead.arquivadoEm = arquivar ? new Date().toISOString() : null;
  registrar(socio.nome, "editou", "lead", `${lead.nome} ${arquivar ? "arquivado" : "voltou ao funil"}`);
}

/**
 * Exclui o lead de vez (pedido do titular, LGPD). Só lead arquivado: arquivar primeiro evita
 * apagar por engano. Diagnósticos, gerações da IA e histórico do lead saem junto.
 */
export async function excluirLeadDeVez(leadId: string, socio: { id: string; nome: string }) {
  const lead = await buscarLead(leadId);
  if (!lead) throw new Error("Lead não encontrado.");
  if (!lead.arquivadoEm) throw new Error("Arquive o lead antes de excluir de vez.");
  if (!modoDemo) {
    const { excluirLeadDeVez } = await neon();
    return excluirLeadDeVez(leadId, socio.id);
  }
  const m = memoria();
  for (const p of m.planosIa.filter((x) => x.leadId === leadId && x.custoBRL > 0))
    (m.usoIa ??= []).push({ finalidade: "Relatório do lead (lead excluído)", custoBRL: p.custoBRL, em: p.criadoEm });
  m.planosIa = m.planosIa.filter((x) => x.leadId !== leadId);
  m.diagnosticos = m.diagnosticos.filter((x) => x.leadId !== leadId);
  m.leads = m.leads.filter((x) => x.id !== leadId);
  for (const c of m.contratos) if (c.leadId === leadId) c.leadId = null;
  registrar(socio.nome, "excluiu", "lead", "Lead excluído de vez (LGPD)");
}

/** Edita dados, próximo passo e valores da proposta do lead, com registro no histórico. */
export async function atualizarLead(dados: DadosEditarLead, socio: { id: string; nome: string }) {
  const lead = await buscarLead(dados.leadId);
  if (!lead) throw new Error("Lead não encontrado.");
  if (!modoDemo) {
    const { atualizarLead } = await neon();
    return atualizarLead(
      dados.leadId,
      {
        nome: dados.nome,
        segmento: dados.segmento || null,
        cidade: dados.cidade || null,
        contatoNome: dados.contatoNome || null,
        contatoTelefone: dados.contatoTelefone || null,
        origem: dados.origem || null,
        donoId: dados.donoId,
        proximoPasso: dados.proximoPasso,
        proximoPassoData: dados.proximoPassoData,
        valorImplantacaoCentavos: Math.round(dados.valorImplantacao * 100),
        mensalidadeCentavos: Math.round(dados.mensalidade * 100),
      },
      socio.id,
    );
  }
  Object.assign(lead, {
    nome: dados.nome,
    segmento: dados.segmento ?? "",
    cidade: dados.cidade ?? "",
    contatoNome: dados.contatoNome ?? "",
    contatoTelefone: dados.contatoTelefone ?? "",
    origem: dados.origem ?? "",
    donoId: dados.donoId,
    proximoPasso: dados.proximoPasso,
    proximoPassoData: dados.proximoPassoData,
    valorImplantacao: dados.valorImplantacao,
    mensalidade: dados.mensalidade,
  });
  registrar(socio.nome, "editou", "lead", dados.nome);
}

/** Salva o diagnóstico da visita. Pontuação, veredito e complexidade são calculados aqui, no servidor. */
export async function salvarDiagnostico(dados: DadosDiagnostico, socio: { id: string; nome: string }) {
  const lead = await buscarLead(dados.leadId);
  if (!lead) throw new Error("Lead não encontrado.");
  const pontuacao = calcularPontuacao(dados.notas);
  const resultado = {
    pontuacao,
    veredito: veredito(pontuacao),
    complexidade: complexidade(dados.tarefas, contarIntegracoes(dados.ferramentas)),
  };
  if (!modoDemo) {
    const { salvarDiagnostico } = await neon();
    const { leadId, ...respostas } = dados;
    const id = await salvarDiagnostico({ leadId, respostas, ...resultado, criadoPor: socio.id }, lead.nome);
    return { ...resultado, id };
  }
  const { leadId: _lead, ...respostas } = dados;
  memoria().diagnosticos.unshift({
    id: crypto.randomUUID(),
    leadId: dados.leadId,
    respostas,
    ...resultado,
    autor: socio.nome,
    criadoEm: new Date().toISOString(),
  });
  lead.pontuacao = resultado.pontuacao;
  lead.veredito = resultado.veredito;
  registrar(socio.nome, "criou", "diagnostico", `${lead.nome} — ${pontuacao} pontos`);
  return { ...resultado, id: memoria().diagnosticos[0]!.id };
}

export async function listarDiagnosticos(leadId: string): Promise<DiagnosticoSalvo[]> {
  if (modoDemo) return memoria().diagnosticos.filter((d) => d.leadId === leadId).map(({ respostas: _r, ...d }) => d);
  const { listarDiagnosticos } = await neon();
  const linhas = await listarDiagnosticos(leadId);
  return linhas.map((d) => ({
    id: d.id,
    leadId: d.leadId,
    pontuacao: d.pontuacao,
    veredito: d.veredito,
    complexidade: d.complexidade,
    autor: d.autor.nome,
    criadoEm: d.criadoEm.toISOString(),
  }));
}

export async function listarHistorico(limite = 300): Promise<EventoHistorico[]> {
  if (modoDemo) return memoria().historico;
  const [{ db }, { historico, socios, leads }, { desc, eq }] = await Promise.all([
    import("@/db"),
    import("@/db/schema"),
    import("drizzle-orm"),
  ]);
  const linhas = await db
    .select({
      id: historico.id,
      atorTipo: historico.atorTipo,
      atorNome: socios.nome,
      acao: historico.acao,
      entidade: historico.entidade,
      detalhes: historico.detalhes,
      leadNome: leads.nome,
      em: historico.criadoEm,
    })
    .from(historico)
    .leftJoin(socios, eq(historico.atorId, socios.id))
    .leftJoin(leads, eq(historico.entidadeId, leads.id))
    .orderBy(desc(historico.criadoEm))
    .limit(limite);

  const acoes = ["criou", "editou", "excluiu", "moveu_etapa", "aprovou", "recusou", "executou"] as const;
  return linhas.map((h) => {
    const d = (h.detalhes ?? {}) as Record<string, unknown>;
    const alvo = h.leadNome ?? (typeof d.nome === "string" ? d.nome : typeof d.descricao === "string" ? d.descricao : h.entidade);
    const extra =
      h.acao === "moveu_etapa" && typeof d.etapa === "string"
        ? ` → ${nomeEtapa(d.etapa as EtapaId)}${typeof d.motivoPerda === "string" ? ` (${d.motivoPerda})` : ""}`
        : typeof d.pontuacao === "number"
          ? ` — ${d.pontuacao} pontos`
          : typeof d.arquivado === "boolean"
            ? d.arquivado ? " (arquivado)" : " (voltou ao funil)"
            : "";
    return {
      id: h.id,
      ator: { tipo: h.atorTipo, nome: h.atorNome ?? (h.atorTipo === "sistema" ? "Sistema" : "Agente") },
      acao: (acoes as readonly string[]).includes(h.acao) ? (h.acao as EventoHistorico["acao"]) : "editou",
      entidade: h.entidade,
      descricao: `${alvo}${extra}`,
      em: h.em.toISOString(),
    };
  });
}

/* ---------------- Nossa empresa ---------------- */
async function consultasEmpresa() {
  return import("@/db/consultas/empresa");
}

/** Dados cadastrais da GTM. No Neon, vazios até o primeiro preenchimento. */
export async function buscarEmpresa(): Promise<DadosEmpresa> {
  if (modoDemo) return memoria().empresa;
  const { buscarEmpresa } = await consultasEmpresa();
  const e = await buscarEmpresa();
  if (!e) return { ...EMPRESA_VAZIA };
  return {
    razaoSocial: e.razaoSocial,
    nomeFantasia: e.nomeFantasia,
    cnpj: e.cnpj,
    email: e.email,
    telefone: e.telefone,
    endereco: e.endereco,
    municipio: e.municipio,
    site: e.site,
    chavePix: e.chavePix,
    abertura: e.abertura ?? "",
    instagram: e.instagram,
    cep: e.cep,
    titular: e.titular,
    atividadePrincipal: e.atividadePrincipal,
    atividadesSecundarias: e.atividadesSecundarias,
    capitalSocial: e.capitalSocial,
  };
}

export async function salvarEmpresa(dados: DadosEmpresa, socio: { id: string; nome: string }) {
  const atual = await buscarEmpresa();
  const campos = (Object.keys(dados) as (keyof DadosEmpresa)[]).filter((k) => dados[k] !== atual[k]);
  if (campos.length === 0) return;
  if (!modoDemo) {
    const { salvarEmpresa } = await consultasEmpresa();
    return salvarEmpresa({ ...dados, abertura: dados.abertura || null }, socio.id, campos);
  }
  memoria().empresa = { ...dados };
  registrar(socio.nome, "editou", "empresa", "Dados da empresa");
}

export async function listarContratos(): Promise<ContratoCliente[]> {
  if (modoDemo) return [...memoria().contratos].sort((a, b) => a.fim.localeCompare(b.fim));
  const { listarContratos } = await consultasEmpresa();
  const linhas = await listarContratos();
  return linhas.map((c) => ({
    id: c.id,
    leadId: c.leadId,
    cliente: c.cliente,
    produto: c.produto,
    inicio: c.inicio,
    fim: c.fim,
    valorMensal: c.valorMensalCentavos / 100,
    valorImplantacao: c.valorImplantacaoCentavos / 100,
    situacao: c.situacao,
    observacoes: c.observacoes,
    documento: c.documento,
    documentoDados: c.documentoDados ?? null,
    documentoEm: c.documentoEm?.toISOString() ?? null,
    criadoEm: c.criadoEm.toISOString(),
  }));
}

/** Guarda o documento gerado para o contrato (Markdown + campos usados). Fica no histórico. */
export async function salvarDocumentoContrato(id: string, documento: string, dados: Record<string, unknown>, socio: { id: string; nome: string }): Promise<boolean> {
  if (modoDemo) {
    const c = memoria().contratos.find((x) => x.id === id);
    if (!c) return false;
    Object.assign(c, { documento, documentoDados: dados, documentoEm: new Date().toISOString() });
    registrar(socio.nome, "editou", "contrato", `Documento gerado — ${c.cliente}`);
    return true;
  }
  return (await consultasEmpresa()).salvarDocumentoContrato(id, documento, dados, socio.id);
}

const camposContrato = (d: DadosContrato) => ({
  leadId: d.leadId || null,
  cliente: d.cliente,
  produto: d.produto,
  inicio: d.inicio,
  fim: d.fim,
  valorMensalCentavos: Math.round(d.valorMensal * 100),
  valorImplantacaoCentavos: Math.round(d.valorImplantacao * 100),
  situacao: d.situacao,
  observacoes: d.observacoes,
});

/** Cria (sem id) ou edita (com id) um contrato, com registro no histórico. */
export async function salvarContrato(d: DadosContrato, socio: { id: string; nome: string }) {
  const anterior = d.id ? (await listarContratos()).find((c) => c.id === d.id) : undefined;
  if (d.id && !anterior) throw new Error("Contrato não encontrado.");
  const encerrou = anterior && anterior.situacao !== "encerrado" && d.situacao === "encerrado";
  const descricao = `Contrato — ${d.cliente}${encerrou ? " (encerrado)" : ""}`;
  if (!modoDemo) {
    const c = await consultasEmpresa();
    if (!d.id) return c.criarContrato(camposContrato(d), socio.id);
    await c.atualizarContrato(d.id, camposContrato(d), socio.id, descricao);
    return d.id;
  }
  const novo: ContratoCliente = {
    id: d.id ?? crypto.randomUUID(),
    leadId: d.leadId || null,
    cliente: d.cliente,
    produto: d.produto,
    inicio: d.inicio,
    fim: d.fim,
    valorMensal: d.valorMensal,
    valorImplantacao: d.valorImplantacao,
    situacao: d.situacao,
    observacoes: d.observacoes,
    criadoEm: anterior?.criadoEm ?? new Date().toISOString(),
  };
  const m = memoria();
  m.contratos = anterior ? m.contratos.map((c) => (c.id === novo.id ? novo : c)) : [novo, ...m.contratos];
  registrar(socio.nome, anterior ? "editou" : "criou", "contrato", descricao);
  return novo.id;
}

/* ---------------- Agenda ---------------- */
export type FonteAgenda = "google" | "demo";

/**
 * Eventos entre duas datas. Com o Google Agenda configurado, lê a agenda real da GTM
 * (o que muda no Google aparece aqui na hora). Sem ele, usa os eventos de demonstração.
 */
export async function listarEventos(de: string, ate: string): Promise<{ eventos: Evento[]; fonte: FonteAgenda; erro?: string }> {
  const g = await import("./google-agenda");
  if (!g.googleAgendaLigado()) {
    return { eventos: memoria().eventos.filter((e) => e.data >= de && e.data <= ate), fonte: "demo" };
  }
  try {
    return { eventos: await g.listarEventosGoogle(de, ate), fonte: "google" };
  } catch (e) {
    return { eventos: [], fonte: "google", erro: e instanceof Error ? e.message : "Falha ao ler o Google Agenda." };
  }
}

/** Cria o evento no Google Agenda (ou na memória da demonstração) e registra no histórico. */
export async function criarEvento(d: DadosEvento, socio: { id: string; nome: string }) {
  const g = await import("./google-agenda");
  if (g.googleAgendaLigado()) {
    const id = await g.criarEventoGoogle(d);
    await registrarNoHistorico(socio, "criou", "evento", `Evento — ${d.titulo}`);
    return id;
  }
  const novo: Evento = { id: crypto.randomUUID(), titulo: d.titulo, data: d.data, inicio: d.inicio, fim: d.fim, socioId: d.socioId, tipo: d.tipo };
  memoria().eventos.push(novo);
  registrar(socio.nome, "criou", "evento", `Evento — ${d.titulo}`);
  return novo.id;
}

export async function excluirEvento(id: string, titulo: string, socio: { id: string; nome: string }) {
  const g = await import("./google-agenda");
  if (g.googleAgendaLigado()) {
    await g.excluirEventoGoogle(id);
    await registrarNoHistorico(socio, "excluiu", "evento", `Evento — ${titulo}`);
    return;
  }
  memoria().eventos = memoria().eventos.filter((e) => e.id !== id);
  registrar(socio.nome, "excluiu", "evento", `Evento — ${titulo}`);
}

/** Histórico de ações sem tabela própria (ex.: eventos que vivem no Google). */
export async function registrarNoHistorico(socio: { id: string; nome: string }, acao: "criou" | "excluiu", entidade: string, nome: string) {
  if (modoDemo) return registrar(socio.nome, acao, entidade, nome);
  const [{ db }, { historico }] = await Promise.all([import("@/db"), import("@/db/schema")]);
  await db.insert(historico).values({ atorTipo: "socio", atorId: socio.id, acao, entidade, detalhes: { nome } });
}

/* ---------------- Chat interno ---------------- */
async function consultasChat() {
  return import("@/db/consultas/chat");
}

/** Últimas mensagens do chat, da mais antiga para a mais nova. */
export async function listarMensagens(): Promise<Mensagem[]> {
  if (modoDemo) return memoria().mensagens;
  const { listarMensagens } = await consultasChat();
  return (await listarMensagens()).map((m) => ({
    id: m.id,
    autorId: m.autorId,
    texto: m.apagadaEm ? "" : m.texto,
    apagada: !!m.apagadaEm,
    em: m.criadoEm.toISOString(),
  }));
}

/** Folga para não perder mensagem gravada perto do corte (o navegador ignora as repetidas pelo id). */
const FOLGA_CURSOR_MS = 5000;

/**
 * Atualização incremental do chat: devolve só mensagens novas ou apagadas desde `cursor`
 * e o novo cursor (hora do servidor). Sem novidade, a resposta é uma lista vazia.
 */
export async function buscarMudancasChat(cursor: string): Promise<{ mensagens: Mensagem[]; cursor: string }> {
  const agora = new Date();
  const desde = new Date(new Date(cursor).getTime() - FOLGA_CURSOR_MS);
  if (modoDemo) {
    const d = desde.toISOString();
    return {
      mensagens: memoria().mensagens.filter((m) => m.em > d || (memoria().apagadasEm[m.id] ?? "") > d),
      cursor: agora.toISOString(),
    };
  }
  const { listarMudancas } = await consultasChat();
  const linhas = await listarMudancas(desde);
  return {
    mensagens: linhas.map((m) => ({
      id: m.id,
      autorId: m.autorId,
      texto: m.apagadaEm ? "" : m.texto,
      apagada: !!m.apagadaEm,
      em: m.criadoEm.toISOString(),
    })),
    cursor: agora.toISOString(),
  };
}

export async function enviarMensagem(texto: string, socio: { id: string }): Promise<Mensagem> {
  if (!modoDemo) {
    const c = await consultasChat();
    const m = await c.criarMensagem(socio.id, texto);
    await c.marcarLido(socio.id);
    return { id: m.id, autorId: m.autorId, texto: m.texto, apagada: false, em: m.criadoEm.toISOString() };
  }
  const nova: Mensagem = { id: crypto.randomUUID(), autorId: socio.id, texto, apagada: false, em: new Date().toISOString() };
  memoria().mensagens.push(nova);
  memoria().leituras[socio.id] = nova.em;
  return nova;
}

/** Só o autor apaga, e só dentro do prazo (MINUTOS_PARA_APAGAR). Devolve se apagou. */
export async function apagarMensagem(id: string, socio: { id: string }): Promise<boolean> {
  const desde = new Date(Date.now() - MINUTOS_PARA_APAGAR * 60_000);
  if (!modoDemo) {
    const { apagarMensagem } = await consultasChat();
    return apagarMensagem(id, socio.id, desde);
  }
  const m = memoria().mensagens.find((x) => x.id === id);
  if (!m || !podeApagar(m, socio.id)) return false;
  m.texto = "";
  m.apagada = true;
  memoria().apagadasEm[m.id] = new Date().toISOString();
  return true;
}

export async function marcarChatLido(socio: { id: string }) {
  if (!modoDemo) {
    const { marcarLido } = await consultasChat();
    return marcarLido(socio.id);
  }
  memoria().leituras[socio.id] = new Date().toISOString();
}

export async function contarMensagensNaoLidas(socio: { id: string }): Promise<number> {
  if (!modoDemo) {
    const { contarNaoLidas } = await consultasChat();
    return contarNaoLidas(socio.id);
  }
  const lido = memoria().leituras[socio.id] ?? "";
  return memoria().mensagens.filter((m) => m.autorId !== socio.id && !m.apagada && m.em > lido).length;
}

/* ---------------- Notificações (Web Push) ---------------- */
type InscricaoPush = { endpoint: string; p256dh: string; auth: string };

export async function salvarInscricaoPush(socio: { id: string }, i: InscricaoPush, aparelho: string) {
  if (modoDemo) {
    memoria().inscricoes = [...(memoria().inscricoes ?? []).filter((x) => x.endpoint !== i.endpoint), { ...i, socioId: socio.id }];
    return;
  }
  const { salvarInscricao } = await consultasChat();
  await salvarInscricao(socio.id, i, aparelho);
}

export async function removerInscricaoPush(endpoint: string) {
  if (modoDemo) {
    memoria().inscricoes = (memoria().inscricoes ?? []).filter((x) => x.endpoint !== endpoint);
    return;
  }
  const { removerInscricoes } = await consultasChat();
  await removerInscricoes([endpoint]);
}

/** Avisa os outros sócios de uma mensagem nova (em todos os aparelhos que ativaram). */
export async function notificarMensagem(autor: { id: string; nome: string }, texto: string) {
  const [{ enviarAvisos, pushConfigurado }, { avisoDeMensagem }] = await Promise.all([import("./push"), import("./regras/chat")]);
  if (!pushConfigurado()) return;
  const lista = modoDemo
    ? (memoria().inscricoes ?? []).filter((x) => x.socioId !== autor.id)
    : await (await consultasChat()).inscricoesDosOutros(autor.id);
  const porSocio = new Map<string, InscricaoPush[]>();
  for (const i of lista) porSocio.set(i.socioId, [...(porSocio.get(i.socioId) ?? []), i]);
  const expirados = (
    await Promise.all(
      [...porSocio].map(async ([socioId, inscricoes]) => {
        const naoLidas = await contarMensagensNaoLidas({ id: socioId });
        return enviarAvisos(inscricoes, avisoDeMensagem(autor.nome, texto, naoLidas));
      }),
    )
  ).flat();
  if (expirados.length && !modoDemo) await (await consultasChat()).removerInscricoes(expirados);
}

/** Avisa todos os sócios, em todos os aparelhos que ativaram. Devolve quantos aparelhos receberam. */
export async function notificarSocios(aviso: { titulo: string; texto: string; url: string; tag?: string; renotify?: boolean }): Promise<number> {
  const { enviarAvisos, pushConfigurado } = await import("./push");
  if (!pushConfigurado()) return 0;
  const lista = modoDemo ? (memoria().inscricoes ?? []) : await (await consultasChat()).todasInscricoes();
  const expirados = await enviarAvisos(lista, aviso);
  if (expirados.length && !modoDemo) await (await consultasChat()).removerInscricoes(expirados);
  return lista.length - expirados.length;
}

/** Notificação de teste só para os aparelhos do próprio sócio. Devolve quantos aparelhos receberam. */
export async function testarPush(socio: { id: string }): Promise<number> {
  const { enviarAvisos, pushConfigurado } = await import("./push");
  if (!pushConfigurado()) return 0;
  const lista = modoDemo
    ? (memoria().inscricoes ?? []).filter((x) => x.socioId === socio.id)
    : await (await consultasChat()).inscricoesDe(socio.id);
  const expirados = await enviarAvisos(lista, { titulo: "GTM Hub", texto: "Notificações ativadas neste aparelho.", url: "/chat" });
  if (expirados.length && !modoDemo) await (await consultasChat()).removerInscricoes(expirados);
  return lista.length - expirados.length;
}

/* ---------------- IA: relatório e plano do protótipo ---------------- */
async function consultasIa() {
  return import("@/db/consultas/ia");
}

const ehUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export type DiagnosticoParaIa = {
  id: string | null;
  pontuacao: number;
  veredito: Veredito;
  complexidade: "baixa" | "media" | "alta" | null;
  respostas: Record<string, unknown>;
  criadoEm: string;
};

/** Diagnóstico com as respostas do checklist: o indicado ou o mais recente do lead. */
export async function buscarDiagnosticoParaIa(leadId: string, diagnosticoId?: string): Promise<DiagnosticoParaIa | null> {
  if (modoDemo) {
    const d = memoria().diagnosticos.find((x) => x.leadId === leadId && (!diagnosticoId || x.id === diagnosticoId));
    return d ? { id: d.id, pontuacao: d.pontuacao, veredito: d.veredito, complexidade: d.complexidade, respostas: d.respostas ?? {}, criadoEm: d.criadoEm } : null;
  }
  if (!ehUuid(leadId) || (diagnosticoId && !ehUuid(diagnosticoId))) return null;
  const { diagnosticoParaIa } = await consultasIa();
  const d = await diagnosticoParaIa(leadId, diagnosticoId);
  return d
    ? { id: d.id, pontuacao: d.pontuacao, veredito: d.veredito, complexidade: d.complexidade, respostas: d.respostas, criadoEm: d.criadoEm.toISOString() }
    : null;
}

/** Gasto estimado com IA no mês corrente (fuso de São Paulo), em reais. */
export async function gastoIaDoMes(): Promise<number> {
  return gastoIaDesde(inicioDoMes());
}

/** Tudo o que a IA já gastou (R$), para não passar dos créditos comprados. */
export async function gastoIaTotal(): Promise<number> {
  return gastoIaDesde(new Date(0));
}

async function gastoIaDesde(desde: Date): Promise<number> {
  if (modoDemo) {
    const planos = memoria().planosIa.filter((p) => new Date(p.criadoEm) >= desde).reduce((a, p) => a + p.custoBRL, 0);
    const outros = (memoria().usoIa ?? []).filter((u) => new Date(u.em) >= desde).reduce((a, u) => a + u.custoBRL, 0);
    return planos + outros;
  }
  const { gastoDesde } = await consultasIa();
  return (await gastoDesde(desde)) / 100;
}

/** Cada uso da IA desde `desde` (relatórios de lead, análises de edital, escopos), para a tela de Automação. */
export async function listarUsosIa(desde: Date): Promise<{ nome: string; custoBRL: number; em: string }[]> {
  if (modoDemo) {
    const m = memoria();
    return [
      ...m.planosIa.filter((p) => new Date(p.criadoEm) >= desde).map((p) => ({ nome: "Relatório do lead", custoBRL: p.custoBRL, em: p.criadoEm })),
      ...(m.usoIa ?? []).filter((u) => new Date(u.em) >= desde).map((u) => ({ nome: u.finalidade, custoBRL: u.custoBRL, em: u.em })),
    ];
  }
  const { usosDesde } = await consultasIa();
  return (await usosDesde(desde)).map((u) => ({ nome: u.nome, custoBRL: u.custoCentavos / 100, em: u.em }));
}

/**
 * Registra o custo de uma chamada de IA que não é um plano (ex.: triagem de e-mail),
 * para entrar no teto mensal. Fica no histórico como "uso_ia", sem tabela nova.
 */
export async function registrarUsoIa(uso: { finalidade: string; modelo: string; custoBRL: number; erro?: string }) {
  if (modoDemo) {
    const m = memoria();
    (m.usoIa ??= []).push({ finalidade: uso.finalidade, custoBRL: uso.custoBRL, em: new Date().toISOString() });
    return;
  }
  const [{ db }, { historico }] = await Promise.all([import("@/db"), import("@/db/schema")]);
  await db.insert(historico).values({
    atorTipo: "sistema",
    acao: "executou",
    entidade: "uso_ia",
    detalhes: { nome: uso.finalidade, modelo: uso.modelo, custoCentavos: Math.round(uso.custoBRL * 100), ...(uso.erro ? { erro: uso.erro } : {}) },
  });
}

export type RegistroGeracao = {
  leadId: string;
  leadNome: string;
  diagnosticoId: string | null;
  conteudo: ConteudoPlanoIA | null;
  erro?: string;
  modelo: string;
  tokens: { entrada: number; saida: number; cacheLeitura: number; cacheEscrita: number };
  custoBRL: number;
  exemplo?: boolean;
};

/** Grava a geração (que deu certo ou não) e o histórico no mesmo lote. Devolve o plano salvo, se houver. */
export async function registrarGeracaoIa(g: RegistroGeracao, socio: { id: string; nome: string }): Promise<PlanoIASalvo | null> {
  const criadoEm = new Date().toISOString();
  if (modoDemo) {
    if (!g.conteudo) {
      registrar(socio.nome, "executou", "plano_ia", `${g.leadNome} — geração falhou`);
      return null;
    }
    const plano: PlanoIASalvo = {
      id: crypto.randomUUID(),
      leadId: g.leadId,
      diagnosticoId: g.diagnosticoId,
      conteudo: g.conteudo,
      modelo: g.modelo,
      tokensEntrada: g.tokens.entrada,
      tokensSaida: g.tokens.saida,
      custoBRL: g.custoBRL,
      autor: socio.nome,
      criadoEm,
      exemplo: !!g.exemplo,
    };
    memoria().planosIa.unshift(plano);
    registrar(socio.nome, "criou", "plano_ia", `${g.leadNome} — relatório e plano`);
    return plano;
  }
  const { salvarPlanoIa } = await consultasIa();
  const id = await salvarPlanoIa(
    {
      leadId: g.leadId,
      diagnosticoId: g.diagnosticoId,
      situacao: g.conteudo ? "ok" : "erro",
      conteudo: g.conteudo,
      erro: g.erro?.slice(0, 500) ?? null,
      modelo: g.modelo,
      tokensEntrada: g.tokens.entrada,
      tokensSaida: g.tokens.saida,
      tokensCacheLeitura: g.tokens.cacheLeitura,
      tokensCacheEscrita: g.tokens.cacheEscrita,
      custoCentavos: Math.round(g.custoBRL * 100),
      criadoPor: socio.id,
    },
    g.leadNome,
  );
  if (!g.conteudo) return null;
  return {
    id,
    leadId: g.leadId,
    diagnosticoId: g.diagnosticoId,
    conteudo: g.conteudo,
    modelo: g.modelo,
    tokensEntrada: g.tokens.entrada,
    tokensSaida: g.tokens.saida,
    custoBRL: g.custoBRL,
    autor: socio.nome,
    criadoEm,
    exemplo: !!g.exemplo,
  };
}

type LinhaPlano = Awaited<ReturnType<Awaited<ReturnType<typeof consultasIa>>["ultimoPlanoIa"]>>;

async function paraPlanoSalvo(r: LinhaPlano): Promise<PlanoIASalvo | null> {
  if (!r?.plano.conteudo || r.plano.situacao !== "ok") return null;
  const { esquemaPlanoIA } = await import("./regras/ia");
  const conteudo = esquemaPlanoIA.safeParse(r.plano.conteudo);
  if (!conteudo.success) return null;
  return {
    id: r.plano.id,
    leadId: r.plano.leadId,
    diagnosticoId: r.plano.diagnosticoId,
    conteudo: conteudo.data,
    modelo: r.plano.modelo,
    tokensEntrada: r.plano.tokensEntrada,
    tokensSaida: r.plano.tokensSaida,
    custoBRL: r.plano.custoCentavos / 100,
    autor: r.autor,
    criadoEm: r.plano.criadoEm.toISOString(),
    // Gerado sem a chave da API (exemplo montado pelo sistema, sem custo).
    exemplo: r.plano.modelo === "exemplo",
  };
}

/** Último relatório e plano que deram certo para o lead. */
export async function ultimoPlanoIa(leadId: string): Promise<PlanoIASalvo | null> {
  if (modoDemo) return memoria().planosIa.find((p) => p.leadId === leadId) ?? null;
  if (!ehUuid(leadId)) return null;
  const { ultimoPlanoIa } = await consultasIa();
  return paraPlanoSalvo(await ultimoPlanoIa(leadId));
}

/* ---------------- Lembretes dos projetos ---------------- */
async function consultasLembretes() {
  return import("@/db/consultas/lembretes");
}

type LinhaLembrete = Awaited<ReturnType<Awaited<ReturnType<typeof consultasLembretes>>["listarTodos"]>>[number];
const paraLembrete = (l: LinhaLembrete): Lembrete => ({
  id: l.id,
  projetoId: l.projetoId,
  tipo: l.tipo,
  assunto: l.assunto,
  prazo: l.prazo,
  responsavelId: l.responsavelId,
  texto: l.texto,
  feito: l.feito,
  feitoEm: l.feitoEm?.toISOString() ?? null,
  feitoPor: l.feitoPor,
  criadoEm: l.criadoEm.toISOString(),
});
const novoLembreteDemo = (p: Partial<Lembrete> & Pick<Lembrete, "texto">): Lembrete => ({
  id: `lb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  projetoId: null,
  tipo: "lembrete",
  assunto: null,
  prazo: null,
  responsavelId: null,
  feito: false,
  feitoEm: null,
  feitoPor: null,
  criadoEm: new Date().toISOString(),
  ...p,
});

/** Lembretes dos projetos indicados, do mais antigo para o mais novo. */
export async function listarLembretes(projetoIds: string[]): Promise<Lembrete[]> {
  if (modoDemo) return (memoria().lembretes ?? []).filter((l) => !!l.projetoId && projetoIds.includes(l.projetoId));
  return (await (await consultasLembretes()).listarLembretes(projetoIds)).map(paraLembrete);
}

/** Todos os lembretes e tarefas (aba Lembretes), do mais antigo para o mais novo. */
/** Leitura repetida na mesma requisição (layout + página) sai da memória: uma consulta só. */
export const listarTodosLembretes = cache(_listarTodosLembretes);
async function _listarTodosLembretes(): Promise<Lembrete[]> {
  if (modoDemo) return [...(memoria().lembretes ?? [])];
  return (await (await consultasLembretes()).listarTodos()).map(paraLembrete);
}

/** Quantos itens existem no mesmo grupo (projeto, assunto ou sem vínculo), sem contar `ignorar`. */
export async function contarNoGrupo(g: { projetoId: string | null; assunto: string | null }, ignorar?: string): Promise<number> {
  const todos = (await listarTodosLembretes()).filter((l) => l.id !== ignorar);
  return todos.filter((l) => (g.projetoId ? l.projetoId === g.projetoId : !l.projetoId && (l.assunto ?? "").toLowerCase() === (g.assunto ?? "").toLowerCase())).length;
}

const nomeDoGrupo = (l: Pick<Lembrete, "projetoId" | "assunto">, projetoNome?: string | null) => projetoNome ?? l.assunto ?? "Lembretes";

export async function criarItem(dados: DadosItem, socio: { id: string; nome: string }, projetoNome: string | null): Promise<string> {
  if (modoDemo) {
    const l = novoLembreteDemo(dados);
    (memoria().lembretes ??= []).push(l);
    registrar(socio.nome, "criou", dados.tipo, `${nomeDoGrupo(dados, projetoNome)} — ${dados.texto}`);
    return l.id;
  }
  return (await consultasLembretes()).criarItem(dados, socio.id, nomeDoGrupo(dados, projetoNome));
}

/** Troca todos os campos de um item (aba Lembretes). Devolve false se não existir. */
export async function atualizarItem(id: string, dados: DadosItem, socio: { id: string; nome: string }, projetoNome: string | null): Promise<boolean> {
  if (modoDemo) {
    const l = (memoria().lembretes ?? []).find((x) => x.id === id);
    if (!l) return false;
    Object.assign(l, dados);
    registrar(socio.nome, "editou", dados.tipo, `${nomeDoGrupo(dados, projetoNome)} — ${dados.texto}`);
    return true;
  }
  return (await consultasLembretes()).atualizarItem(id, dados, socio.id, nomeDoGrupo(dados, projetoNome));
}

/** Marca, edita ou exclui um item pelo id (aba Lembretes). Devolve false se não existir. */
export async function alterarItem(
  id: string,
  mudanca: { tipo: "marcar"; feito: boolean } | { tipo: "editar"; texto: string } | { tipo: "excluir" },
  socio: { id: string; nome: string },
): Promise<boolean> {
  if (modoDemo) {
    const m = memoria();
    const l = (m.lembretes ?? []).find((x) => x.id === id);
    if (!l) return false;
    const projeto = l.projetoId ? m.projetos?.find((p) => p.id === l.projetoId)?.nome : null;
    const grupo = nomeDoGrupo(l, projeto);
    if (mudanca.tipo === "marcar") {
      Object.assign(l, { feito: mudanca.feito, feitoEm: mudanca.feito ? new Date().toISOString() : null, feitoPor: mudanca.feito ? socio.id : null });
      registrar(socio.nome, mudanca.feito ? "executou" : "editou", l.tipo, `${grupo} — ${l.texto}${mudanca.feito ? " (feito)" : " (reaberto)"}`);
    } else if (mudanca.tipo === "editar") {
      registrar(socio.nome, "editou", l.tipo, `${grupo} — ${l.texto} → ${mudanca.texto}`);
      l.texto = mudanca.texto;
    } else {
      m.lembretes = (m.lembretes ?? []).filter((x) => x !== l);
      registrar(socio.nome, "excluiu", l.tipo, `${grupo} — ${l.texto}`);
    }
    return true;
  }
  return (await consultasLembretes()).alterarItem(id, mudanca, socio.id);
}

export async function contarLembretes(projetoId: string): Promise<number> {
  if (modoDemo) return (memoria().lembretes ?? []).filter((l) => l.projetoId === projetoId).length;
  return (await consultasLembretes()).contarLembretes(projetoId);
}

export async function criarLembrete(projeto: { id: string; nome: string }, texto: string, socio: { id: string; nome: string }): Promise<string> {
  if (modoDemo) {
    const m = memoria();
    const id = `lb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    (m.lembretes ??= []).push(novoLembreteDemo({ id, projetoId: projeto.id, texto }));
    registrar(socio.nome, "criou", "lembrete", `${projeto.nome} — ${texto}`);
    return id;
  }
  return (await consultasLembretes()).criarLembrete(projeto.id, texto, socio.id, projeto.nome);
}

export async function editarLembrete(id: string, projeto: { id: string; nome: string }, texto: string, socio: { id: string; nome: string }): Promise<boolean> {
  if (modoDemo) {
    const l = (memoria().lembretes ?? []).find((x) => x.id === id && x.projetoId === projeto.id);
    if (!l) return false;
    registrar(socio.nome, "editou", "lembrete", `${projeto.nome} — ${l.texto} → ${texto}`);
    l.texto = texto;
    return true;
  }
  return (await consultasLembretes()).editarLembrete(id, projeto.id, texto, socio.id, projeto.nome);
}

export async function excluirLembrete(id: string, projeto: { id: string; nome: string }, socio: { id: string; nome: string }): Promise<boolean> {
  if (modoDemo) {
    const m = memoria();
    const l = (m.lembretes ?? []).find((x) => x.id === id && x.projetoId === projeto.id);
    if (!l) return false;
    m.lembretes = (m.lembretes ?? []).filter((x) => x !== l);
    registrar(socio.nome, "excluiu", "lembrete", `${projeto.nome} — ${l.texto}`);
    return true;
  }
  return (await consultasLembretes()).excluirLembrete(id, projeto.id, socio.id, projeto.nome);
}

export async function marcarLembrete(id: string, projeto: { id: string; nome: string }, feito: boolean, socio: { id: string; nome: string }): Promise<boolean> {
  if (modoDemo) {
    const l = (memoria().lembretes ?? []).find((x) => x.id === id && x.projetoId === projeto.id);
    if (!l) return false;
    Object.assign(l, { feito, feitoEm: feito ? new Date().toISOString() : null, feitoPor: feito ? socio.id : null });
    registrar(socio.nome, feito ? "executou" : "editou", "lembrete", `${projeto.nome} — ${l.texto}${feito ? " (feito)" : " (reaberto)"}`);
    return true;
  }
  return (await consultasLembretes()).marcarLembrete(id, projeto.id, feito, socio.id, projeto.nome);
}

/* ---------------- Projetos ---------------- */
async function consultasProjetos() {
  return import("@/db/consultas/projetos");
}

const paraProjeto = (p: {
  id: string;
  nome: string;
  cliente: string;
  leadId: string | null;
  situacao: ProjetoSalvo["situacao"];
  donoId: string | null;
  prazo: string;
  repositorio: string;
  descricao: string;
}): ProjetoSalvo => ({ id: p.id, nome: p.nome, cliente: p.cliente, leadId: p.leadId, situacao: p.situacao, donoId: p.donoId, prazo: p.prazo, repositorio: p.repositorio, descricao: p.descricao });

export async function listarProjetos(): Promise<ProjetoSalvo[]> {
  if (modoDemo) return [...(memoria().projetos ?? [])].sort((a, b) => a.prazo.localeCompare(b.prazo));
  return (await (await consultasProjetos()).listarProjetos()).map(paraProjeto);
}

export async function buscarProjeto(id: string): Promise<ProjetoSalvo | null> {
  if (modoDemo) return memoria().projetos?.find((p) => p.id === id) ?? null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const p = await (await consultasProjetos()).buscarProjeto(id);
  return p ? paraProjeto(p) : null;
}

export async function criarProjeto(dados: DadosProjeto, socio: { id: string; nome: string }): Promise<string> {
  if (modoDemo) {
    const id = `pj-${Date.now()}`;
    (memoria().projetos ??= []).push({ id, ...dados });
    registrar(socio.nome, "criou", "projeto", `${dados.nome} — ${dados.cliente}`);
    return id;
  }
  return (await consultasProjetos()).criarProjeto(dados, socio.id);
}

export async function editarProjeto(id: string, dados: DadosProjeto, socio: { id: string; nome: string }): Promise<boolean> {
  const antes = await buscarProjeto(id);
  if (!antes) return false;
  const mudou = antes.situacao !== dados.situacao ? NOME_SITUACAO_PROJETO[dados.situacao] : null;
  if (modoDemo) {
    Object.assign(antes, dados);
    registrar(socio.nome, "editou", "projeto", `${dados.nome}${mudou ? ` → ${mudou}` : ""}`);
    return true;
  }
  await (await consultasProjetos()).editarProjeto(id, dados, socio.id, mudou);
  return true;
}

export async function excluirProjeto(id: string, socio: { id: string; nome: string }): Promise<boolean> {
  const antes = await buscarProjeto(id);
  if (!antes) return false;
  if (modoDemo) {
    const m = memoria();
    m.projetos = (m.projetos ?? []).filter((p) => p.id !== id);
    m.lembretes = (m.lembretes ?? []).filter((l) => l.projetoId !== id);
    registrar(socio.nome, "excluiu", "projeto", antes.nome);
    return true;
  }
  await (await consultasProjetos()).excluirProjeto(id, antes.nome, socio.id);
  return true;
}

/* ---------------- Ideias (mural) ---------------- */
async function consultasIdeias() {
  return import("@/db/consultas/ideias");
}

export async function listarIdeias(): Promise<Ideia[]> {
  if (modoDemo) return [...(memoria().ideias ?? [])].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  return (await (await consultasIdeias()).listarIdeias()).map((i) => ({
    id: i.id,
    autorId: i.autorId,
    titulo: i.titulo,
    texto: i.texto,
    situacao: i.situacao,
    criadoEm: i.criadoEm.toISOString(),
    finalizadaEm: i.finalizadaEm?.toISOString() ?? null,
    finalizadaPor: i.finalizadaPor,
    marcadores: i.marcadores,
  }));
}

export async function buscarIdeia(id: string): Promise<Pick<Ideia, "id" | "autorId" | "titulo" | "situacao"> | null> {
  if (modoDemo) return memoria().ideias?.find((i) => i.id === id) ?? null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await consultasIdeias()).buscarIdeia(id);
}

export async function criarIdeia(titulo: string, texto: string, socio: { id: string; nome: string }): Promise<string> {
  if (modoDemo) {
    const id = `id-${Date.now()}`;
    (memoria().ideias ??= []).push({ id, autorId: socio.id, titulo, texto, situacao: "aberta", criadoEm: new Date().toISOString(), finalizadaEm: null, finalizadaPor: null, marcadores: [] });
    registrar(socio.nome, "criou", "ideia", titulo);
    return id;
  }
  return (await consultasIdeias()).criarIdeia(titulo, texto, socio.id);
}

export async function marcarIdeia(ideia: { id: string; titulo: string }, socio: { id: string; nome: string }, marcador: Marcador | null) {
  if (modoDemo) {
    const i = memoria().ideias?.find((x) => x.id === ideia.id);
    if (!i) return;
    i.marcadores = i.marcadores.filter((m) => m.socioId !== socio.id);
    if (marcador) {
      i.marcadores.push({ socioId: socio.id, marcador });
      registrar(socio.nome, "aprovou", "ideia", `${ideia.titulo} — ${marcador}`);
    }
    return;
  }
  await (await consultasIdeias()).marcarIdeia(ideia.id, socio.id, marcador, ideia.titulo);
}

export async function mudarSituacaoIdeia(ideia: { id: string; titulo: string }, situacao: "aberta" | "finalizada", socio: { id: string; nome: string }) {
  if (modoDemo) {
    const i = memoria().ideias?.find((x) => x.id === ideia.id);
    if (!i) return;
    Object.assign(i, { situacao, finalizadaEm: situacao === "finalizada" ? new Date().toISOString() : null, finalizadaPor: situacao === "finalizada" ? socio.id : null });
    registrar(socio.nome, situacao === "finalizada" ? "executou" : "editou", "ideia", `${ideia.titulo}${situacao === "finalizada" ? " (finalizada)" : " (reaberta)"}`);
    return;
  }
  await (await consultasIdeias()).mudarSituacaoIdeia(ideia.id, situacao, socio.id, ideia.titulo);
}

export async function excluirIdeia(ideia: { id: string; titulo: string }, socio: { id: string; nome: string }) {
  if (modoDemo) {
    const m = memoria();
    m.ideias = (m.ideias ?? []).filter((i) => i.id !== ideia.id);
    registrar(socio.nome, "excluiu", "ideia", ideia.titulo);
    return;
  }
  await (await consultasIdeias()).excluirIdeia(ideia.id, socio.id, ideia.titulo);
}

/* ---------------- Relatórios da Muse ---------------- */
async function consultasMuse() {
  return import("@/db/consultas/muse");
}

/** Envios (data + turno) dos últimos 30 dias, do mais novo para o mais antigo. */
export async function listarEdicoesMuse(): Promise<EdicaoMuse[]> {
  if (modoDemo) {
    const mapa = new Map<string, EdicaoMuse>();
    for (const r of memoria().muse ?? []) {
      const e = mapa.get(`${r.data}|${r.turno}`) ?? { data: r.data, turno: r.turno, total: 0, naoLidos: 0 };
      e.total++;
      if (!r.lido) e.naoLidos++;
      mapa.set(`${r.data}|${r.turno}`, e);
    }
    return [...mapa.values()].sort((a, b) => b.data.localeCompare(a.data) || b.turno.localeCompare(a.turno));
  }
  return (await consultasMuse()).listarEdicoes();
}

export async function listarRelatoriosMuse(data: string, turno: TurnoMuse): Promise<RelatorioMuse[]> {
  if (modoDemo) return (memoria().muse ?? []).filter((r) => r.data === data && r.turno === turno);
  return (await consultasMuse()).listarRelatorios(data, turno);
}

export async function marcarRelatoriosMuseLidos(data: string, turno: TurnoMuse, socio: { id: string; nome: string; email: string }, descricao: string) {
  if (modoDemo) {
    for (const r of memoria().muse ?? []) {
      if (r.data === data && r.turno === turno && !r.lido) Object.assign(r, { lido: true, lidoPor: socio.email });
    }
    registrar(socio.nome, "editou", "muse_relatorio", descricao);
    return;
  }
  await (await consultasMuse()).marcarLidos(data, turno, socio, descricao);
}

export async function listarRelatoriosMuseDoTipo(tipo: TipoMuse, dias: number): Promise<RelatorioMuse[]> {
  if (modoDemo) {
    return (memoria().muse ?? []).filter((r) => r.tipo === tipo).sort((a, b) => b.data.localeCompare(a.data) || b.turno.localeCompare(a.turno));
  }
  return (await consultasMuse()).listarRelatoriosDoTipo(tipo, dias);
}

/** Histórico recente (todos os tipos, só relatórios com métricas) para os gráficos de tendência. */
export async function listarHistoricoMuse(dias: number): Promise<RelatorioMuse[]> {
  if (modoDemo) return (memoria().muse ?? []).filter((r) => Object.keys(r.metricas).length > 0);
  return (await consultasMuse()).listarHistorico(dias);
}

/* ---------------- Posts da Muse ---------------- */
export async function listarPostsMuse(dias: number): Promise<Post[]> {
  if (modoDemo) return [...(memoria().posts ?? [])].sort((a, b) => (b.data ?? "").localeCompare(a.data ?? "") || b.criadoEm.localeCompare(a.criadoEm));
  return (await consultasMuse()).listarPosts(dias);
}

export async function listarSugestoesDecididas(dias: number): Promise<Set<string>> {
  if (modoDemo) return new Set(memoria().sugestoesDecididas ?? []);
  return new Set(await (await consultasMuse()).listarSugestoesDecididas(dias));
}

/** Aprova um post: ele entra na fila e a Muse publica na data e no turno escolhidos. */
export async function aprovarPostMuse(dados: DadosAprovarPost, socio: { id: string; nome: string }, nome: string): Promise<string> {
  if (modoDemo) {
    const m = memoria();
    const id = crypto.randomUUID();
    (m.posts ??= []).push({
      id, rede: dados.rede, destino: dados.destino, texto: dados.texto, midiaUrl: dados.midiaUrl ?? null, tipoMidia: dados.tipoMidia ?? null,
      turno: dados.turno, data: dados.data, status: "pending", postUrl: null, publicadoEm: null, erro: null, criadoEm: new Date().toISOString(),
    });
    if (dados.sugestao) (m.sugestoesDecididas ??= []).push(dados.sugestao);
    registrar(socio.nome, "aprovou", "post", nome);
    return id;
  }
  return (await consultasMuse()).criarPost(dados, socio.id, nome);
}

export async function descartarSugestaoMuse(chave: string, titulo: string, socio: { id: string; nome: string }) {
  if (modoDemo) {
    (memoria().sugestoesDecididas ??= []).push(chave);
    registrar(socio.nome, "recusou", "sugestao_muse", titulo);
    return;
  }
  await (await consultasMuse()).descartarSugestao(chave, titulo, socio.id);
}

/** Tira da fila um post ainda não publicado. Devolve false se ele já saiu da fila. */
export async function cancelarPostMuse(id: string, socio: { id: string; nome: string }, nome: string): Promise<boolean> {
  if (modoDemo) {
    const m = memoria();
    const antes = m.posts?.length ?? 0;
    m.posts = (m.posts ?? []).filter((p) => !(p.id === id && p.status === "pending"));
    if (m.posts.length === antes) return false;
    registrar(socio.nome, "excluiu", "post", nome);
    return true;
  }
  return (await consultasMuse()).cancelarPost(id, socio.id, nome);
}

/* ---------------- Documentos da GTM (certidões, CCMEI, atestados) ---------------- */
async function consultasDocumentos() {
  return import("@/db/consultas/documentos");
}

export async function listarDocumentos(): Promise<DocumentoEmpresa[]> {
  if (modoDemo) return (memoria().documentos ??= structuredClone(DOCUMENTOS_DEMO));
  return (await consultasDocumentos()).listarDocumentos();
}

/** Cria (sem id) ou edita. Devolve o id, ou null se o documento não existe. */
export async function salvarDocumento(d: DadosDocumento, socio: { id: string; nome: string }): Promise<string | null> {
  if (!modoDemo) return (await consultasDocumentos()).salvarDocumento(d, socio.id);
  const lista = await listarDocumentos();
  const anterior = d.id ? lista.find((x) => x.id === d.id) : undefined;
  if (d.id && !anterior) return null;
  const novo: DocumentoEmpresa = {
    id: d.id ?? `demo-doc-${crypto.randomUUID().slice(0, 8)}`,
    tipo: d.tipo,
    nome: d.nome,
    validade: d.validade || null,
    emitidoEm: d.emitidoEm || null,
    link: d.link,
    observacoes: d.observacoes,
    atualizadoEm: new Date().toISOString(),
  };
  memoria().documentos = anterior ? lista.map((x) => (x.id === novo.id ? novo : x)) : [...lista, novo];
  registrar(socio.nome, anterior ? "editou" : "criou", "documento", d.nome);
  return novo.id;
}

export async function excluirDocumento(id: string, socio: { id: string; nome: string }): Promise<boolean> {
  if (!modoDemo) return (await consultasDocumentos()).excluirDocumento(id, socio.id);
  const lista = await listarDocumentos();
  const alvo = lista.find((x) => x.id === id);
  if (!alvo) return false;
  memoria().documentos = lista.filter((x) => x.id !== id);
  registrar(socio.nome, "excluiu", "documento", alvo.nome);
  return true;
}

/* ---------------- Editais (radar) ---------------- */
async function consultasEditais() {
  return import("@/db/consultas/editais");
}

export async function listarEditaisRadar(): Promise<EditalRadar[]> {
  if (modoDemo) return (memoria().editais ??= structuredClone(EDITAIS_DEMO));
  return (await consultasEditais()).listarEditais();
}

export async function buscarEditalRadar(id: string): Promise<EditalRadar | null> {
  if (modoDemo) return (await listarEditaisRadar()).find((e) => e.id === id) ?? null;
  return (await consultasEditais()).buscarEdital(id);
}

export async function listarExecucoesRadar(): Promise<ExecucaoRadar[]> {
  if (modoDemo) return (memoria().execucoesRadar ??= structuredClone(EXECUCOES_DEMO));
  return (await consultasEditais()).ultimasExecucoes();
}

/** Grava o resultado de uma fonte do radar. Na demonstração não há rede: só registra a execução. */
export async function salvarRadar(fonte: FonteEdital, lista: EditalEncontrado[]) {
  if (modoDemo) {
    const execucoes = (memoria().execucoesRadar ??= structuredClone(EXECUCOES_DEMO)).filter((x) => x.fonte !== fonte);
    execucoes.push({ fonte, ok: true, encontrados: lista.length, novos: 0, erro: null, criadoEm: new Date().toISOString() });
    memoria().execucoesRadar = execucoes;
    return { encontrados: lista.length, novos: 0, novasChaves: [] as string[] };
  }
  return (await consultasEditais()).salvarDoRadar(fonte, lista);
}

/** Execuções recentes de cada fonte (até três), para o aviso de falhas seguidas. */
export async function listarExecucoesRecentesRadar(): Promise<ExecucaoRadar[]> {
  if (modoDemo) return listarExecucoesRadar();
  return (await consultasEditais()).execucoesRecentes();
}

export async function registrarFalhaRadar(fonte: FonteEdital, erro: string) {
  if (modoDemo) return;
  await (await consultasEditais()).registrarFalha(fonte, erro);
}

export async function mudarSituacaoEdital(id: string, situacao: SituacaoEdital, socio: Socio): Promise<boolean> {
  if (modoDemo) {
    const e = (await listarEditaisRadar()).find((x) => x.id === id);
    if (!e) return false;
    e.situacao = situacao;
    e.situacaoPor = socio.id;
    e.situacaoEm = new Date().toISOString();
    e.etapas = registrarEtapa(e.etapas, situacao, socio.id);
    registrar(socio.nome, "editou", "edital", `${e.titulo}: ${NOME_SITUACAO_EDITAL[situacao]}`);
    return true;
  }
  return (await consultasEditais()).mudarSituacao(id, situacao, socio.id);
}

/** Guarda o resultado do edital depois da inscrição. `nome` descreve a mudança no histórico. */
export async function salvarResultadoEdital(id: string, resultado: ResultadoEdital, socio: Socio, nome = "Resultado registrado"): Promise<boolean> {
  if (modoDemo) {
    const e = (await listarEditaisRadar()).find((x) => x.id === id);
    if (!e) return false;
    e.resultado = resultado;
    registrar(socio.nome, "editou", "edital", `${nome} — ${e.titulo}`);
    return true;
  }
  return (await consultasEditais()).salvarResultado(id, resultado, socio.id, nome);
}

/** Guarda a análise completa do edital (IA ou exemplo). */
export async function salvarAnaliseEdital(id: string, analise: AnaliseSalva, socio: Socio): Promise<boolean> {
  if (modoDemo) {
    const e = (await listarEditaisRadar()).find((x) => x.id === id);
    if (!e) return false;
    e.analise = analise;
    e.analiseEm = analise.criadoEm;
    registrar(socio.nome, "executou", "edital", `Análise — ${e.titulo}`);
    return true;
  }
  return (await consultasEditais()).salvarAnalise(id, analise, socio.id);
}

/** Marca que os prazos do edital foram lançados na Agenda. */
export async function marcarAgendaEdital(id: string, quantas: number, socio: Socio): Promise<boolean> {
  if (modoDemo) {
    const e = (await listarEditaisRadar()).find((x) => x.id === id);
    if (!e) return false;
    e.agendaEm = new Date().toISOString();
    registrar(socio.nome, "criou", "edital", `Prazos na Agenda (${quantas}) — ${e.titulo}`);
    return true;
  }
  return (await consultasEditais()).marcarAgenda(id, socio.id, quantas);
}

/* ---------------- Lançamentos do financeiro ---------------- */
async function consultasLancamentos() {
  return import("@/db/consultas/lancamentos");
}
const lancamentosDemo = () => (memoria().lancamentos ??= structuredClone(LANCAMENTOS_DEMO));

/** Lançamentos manuais entre duas datas (inclusive), dos mais recentes para os mais antigos. */
export async function listarLancamentos(de: string, ate: string): Promise<LancamentoManual[]> {
  if (!modoDemo) return (await consultasLancamentos()).listarLancamentos(de, ate);
  return lancamentosDemo()
    .filter((l) => l.data >= de && l.data <= ate)
    .sort((a, b) => b.data.localeCompare(a.data) || b.criadoEm.localeCompare(a.criadoEm));
}

/** Baixas de mensalidade, de qualquer data. */
export async function listarPagamentosMensalidade(): Promise<LancamentoManual[]> {
  if (!modoDemo) return (await consultasLancamentos()).listarPagamentosMensalidade();
  return lancamentosDemo().filter((l) => l.mensalidade);
}

export async function buscarLancamento(id: string): Promise<LancamentoManual | null> {
  if (!modoDemo) return (await consultasLancamentos()).buscarLancamento(id);
  return lancamentosDemo().find((l) => l.id === id) ?? null;
}

/** Cria (sem id) ou edita. Devolve o id, ou null se o lançamento não existe. */
export async function salvarLancamento(d: DadosLancamento, socio: { id: string; nome: string }): Promise<string | null> {
  if (!modoDemo) return (await consultasLancamentos()).salvarLancamento(d, socio.id);
  const lista = lancamentosDemo();
  const anterior = d.id ? lista.find((x) => x.id === d.id) : undefined;
  if (d.id && !anterior) return null;
  const novo: LancamentoManual = {
    id: d.id ?? `demo-l-${crypto.randomUUID().slice(0, 8)}`,
    tipo: d.tipo,
    valor: d.valor,
    data: d.data,
    descricao: d.descricao,
    categoria: d.categoria,
    contratoId: d.contratoId,
    cliente: d.cliente,
    mensalidade: d.mensalidade,
    comprovante: d.comprovante,
    observacoes: d.observacoes,
    criadoPor: anterior?.criadoPor ?? socio.id,
    criadoEm: anterior?.criadoEm ?? new Date().toISOString(),
  };
  memoria().lancamentos = anterior ? lista.map((x) => (x.id === novo.id ? novo : x)) : [...lista, novo];
  registrar(socio.nome, anterior ? "editou" : "criou", "lancamento", d.descricao);
  return novo.id;
}

export async function excluirLancamento(id: string, socio: { id: string; nome: string }): Promise<boolean> {
  if (!modoDemo) return (await consultasLancamentos()).excluirLancamento(id, socio.id);
  const lista = lancamentosDemo();
  const alvo = lista.find((x) => x.id === id);
  if (!alvo) return false;
  memoria().lancamentos = lista.filter((x) => x.id !== id);
  registrar(socio.nome, "excluiu", "lancamento", alvo.descricao);
  return true;
}
