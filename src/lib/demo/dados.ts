// Dados de demonstração — TODOS FICTÍCIOS. Usados enquanto o Neon não está configurado.
// As datas são relativas a hoje, para a demonstração nunca ficar velha.
import { hojeISO, somarDias } from "../formato";
import type { DocumentoEmpresa } from "../regras/documentos";
import type { EtapaId } from "../regras/funil";
import type { LancamentoManual } from "../regras/lancamentos";
import type { EditalRadar, ExecucaoRadar } from "../regras/radar-editais";
import type { RelatorioMuse } from "../regras/muse";
import type { Veredito } from "../regras/pontuacao";

const H = hojeISO();
const d = (dias: number) => somarDias(H, dias);
const ts = (dias: number, hora = "10:00") => `${d(dias)}T${hora}:00-03:00`;

export type Socio = { id: string; nome: string; email: string; area: string; cor: string; foco: string; vistoEm?: string | null; fotoEm?: string | null };

export const SOCIOS: Socio[] = [
  { id: "s-gabriel", nome: "Gabriel", email: "gabriel@exemplo.test", area: "Tecnologia e produto", cor: "#3f6fd8", foco: "Implantações e agentes de IA" },
  { id: "s-thalis", nome: "Thalis", email: "thalis@exemplo.test", area: "Comercial e relacionamento", cor: "#eb6834", foco: "Visitas, propostas e pós-venda" },
  { id: "s-mateus", nome: "Mateus", email: "mateus@exemplo.test", area: "Financeiro e editais", cor: "#1baf7a", foco: "Caixa, contratos e captação" },
];
export const socioPorId = (id: string) => SOCIOS.find((s) => s.id === id);

export type Lead = {
  id: string;
  nome: string;
  segmento: string;
  cidade: string;
  contatoNome: string;
  contatoTelefone: string;
  origem: string;
  etapa: EtapaId;
  donoId: string;
  proximoPasso: string;
  proximoPassoData: string;
  motivoPerda: string | null;
  etapaDesde: string;
  criadoEm: string;
  pontuacao: number | null;
  veredito: Veredito | null;
  valorImplantacao: number;
  mensalidade: number;
  /** Arquivado: fora do funil e das contas, com ficha e histórico preservados. */
  arquivadoEm?: string | null;
};

let n = 0;
const lead = (p: Partial<Lead> & Pick<Lead, "nome" | "segmento" | "etapa" | "donoId" | "proximoPasso">, desde: number, prox: number): Lead => ({
  id: `l-${++n}`,
  cidade: "Marilândia",
  contatoNome: "Contato (exemplo)",
  contatoTelefone: "(27) 90000-00" + String(n).padStart(2, "0"),
  origem: "Indicação",
  motivoPerda: null,
  pontuacao: null,
  veredito: null,
  valorImplantacao: 0,
  mensalidade: 0,
  ...p,
  proximoPassoData: d(prox),
  etapaDesde: ts(-desde),
  criadoEm: ts(-desde - 6),
});

export const LEADS_INICIAIS: Lead[] = [
  lead({ nome: "Padaria Pão do Vale (exemplo)", segmento: "Padaria", etapa: "lead", donoId: "s-thalis", proximoPasso: "Ligar para agendar visita", origem: "Instagram" }, 2, 1),
  lead({ nome: "Oficina Roda Firme (exemplo)", segmento: "Oficina", etapa: "lead", donoId: "s-thalis", proximoPasso: "Enviar apresentação pelo WhatsApp", origem: "Visita espontânea", cidade: "Colatina" }, 9, -1),
  lead({ nome: "Ótica Vista Clara (exemplo)", segmento: "Loja de roupas", etapa: "lead", donoId: "s-mateus", proximoPasso: "Confirmar interesse", origem: "Evento" }, 1, 3),
  lead({ nome: "Clínica Sorriso Leve (exemplo)", segmento: "Clínica", etapa: "visita", donoId: "s-thalis", proximoPasso: "Visita de diagnóstico às 14h", origem: "Indicação", pontuacao: 78, veredito: "quente" }, 3, 0),
  lead({ nome: "Mercadinho Bom Preço (exemplo)", segmento: "Mercado", etapa: "visita", donoId: "s-gabriel", proximoPasso: "Levantar fluxo de estoque", origem: "Google", pontuacao: 52, veredito: "morno", cidade: "Colatina" }, 11, 2),
  lead({ nome: "Academia Movimento (exemplo)", segmento: "Academia", etapa: "proposta", donoId: "s-thalis", proximoPasso: "Apresentar proposta revisada", origem: "Instagram", pontuacao: 81, veredito: "quente", valorImplantacao: 2400, mensalidade: 390 }, 4, 2),
  lead({ nome: "Restaurante Sabor da Serra (exemplo)", segmento: "Restaurante", etapa: "proposta", donoId: "s-gabriel", proximoPasso: "Cobrar retorno da proposta", origem: "Indicação", pontuacao: 63, veredito: "morno", valorImplantacao: 1800, mensalidade: 290 }, 8, -2),
  lead({ nome: "Farmácia Vida Plena (exemplo)", segmento: "Farmácia", etapa: "fechado", donoId: "s-mateus", proximoPasso: "Assinar contrato", origem: "Evento", pontuacao: 74, veredito: "quente", valorImplantacao: 3200, mensalidade: 450 }, 2, 1),
  lead({ nome: "Clínica Bem Estar (exemplo)", segmento: "Clínica", etapa: "em_desenvolvimento", donoId: "s-gabriel", proximoPasso: "Entregar agente de agendamento", origem: "Indicação", pontuacao: 86, veredito: "quente", valorImplantacao: 3800, mensalidade: 490 }, 6, 4),
  lead({ nome: "Loja Estilo Vivo (exemplo)", segmento: "Loja de roupas", etapa: "em_desenvolvimento", donoId: "s-gabriel", proximoPasso: "Testar catálogo no WhatsApp", origem: "Instagram", pontuacao: 69, veredito: "morno", valorImplantacao: 2200, mensalidade: 320 }, 12, 0),
  lead({ nome: "Padaria São José (exemplo)", segmento: "Padaria", etapa: "manutencao", donoId: "s-thalis", proximoPasso: "Revisão mensal de uso", origem: "Indicação", pontuacao: 72, veredito: "quente", valorImplantacao: 1900, mensalidade: 290 }, 60, 6),
  lead({ nome: "Auto Peças Central (exemplo)", segmento: "Oficina", etapa: "manutencao", donoId: "s-mateus", proximoPasso: "Ajustar respostas automáticas", origem: "Google", pontuacao: 66, veredito: "morno", valorImplantacao: 2100, mensalidade: 340, cidade: "Colatina" }, 95, 9),
  lead({ nome: "Pet Shop Amigo Fiel (exemplo)", segmento: "Loja de roupas", etapa: "perdido", donoId: "s-thalis", proximoPasso: "Retomar contato em 90 dias", origem: "Instagram", motivoPerda: "Preço acima do orçamento", pontuacao: 38, veredito: "frio" }, 20, 70),
  lead({ nome: "Sorveteria Gelato (exemplo)", segmento: "Restaurante", etapa: "perdido", donoId: "s-gabriel", proximoPasso: "Retomar no verão", origem: "Visita espontânea", motivoPerda: "Sem urgência agora", pontuacao: 41, veredito: "frio" }, 32, 50),
];

export type EventoHistorico = {
  id: string;
  ator: { tipo: "socio" | "agente" | "sistema"; nome: string };
  acao: "criou" | "editou" | "excluiu" | "moveu_etapa" | "aprovou" | "recusou" | "executou";
  entidade: string;
  descricao: string;
  em: string;
};

export const HISTORICO_INICIAL: EventoHistorico[] = [
  { id: "h1", ator: { tipo: "socio", nome: "Thalis" }, acao: "moveu_etapa", entidade: "lead", descricao: "Academia Movimento (exemplo) → Proposta", em: ts(0, "09:12") },
  { id: "h2", ator: { tipo: "agente", nome: "Agente de follow-up" }, acao: "criou", entidade: "aprovacao", descricao: "Mensagem de retorno para Restaurante Sabor da Serra", em: ts(0, "08:30") },
  { id: "h3", ator: { tipo: "socio", nome: "Mateus" }, acao: "editou", entidade: "mensalidade", descricao: "Padaria São José — marcada como paga", em: ts(-1, "17:40") },
  { id: "h4", ator: { tipo: "socio", nome: "Gabriel" }, acao: "criou", entidade: "projeto", descricao: "Agente de agendamento — Clínica Bem Estar", em: ts(-1, "15:05") },
  { id: "h5", ator: { tipo: "sistema", nome: "Radar de editais" }, acao: "executou", entidade: "edital", descricao: "2 novos editais encontrados", em: ts(-2, "06:00") },
  { id: "h6", ator: { tipo: "socio", nome: "Thalis" }, acao: "criou", entidade: "diagnostico", descricao: "Clínica Sorriso Leve — 78 pontos (Quente)", em: ts(-2, "14:22") },
  { id: "h7", ator: { tipo: "socio", nome: "Mateus" }, acao: "criou", entidade: "contrato", descricao: "Contrato Farmácia Vida Plena gerado a partir da proposta", em: ts(-3, "11:10") },
  { id: "h8", ator: { tipo: "socio", nome: "Gabriel" }, acao: "aprovou", entidade: "aprovacao", descricao: "Lembrete de pagamento para Auto Peças Central", em: ts(-3, "09:02") },
  { id: "h9", ator: { tipo: "socio", nome: "Thalis" }, acao: "moveu_etapa", entidade: "lead", descricao: "Pet Shop Amigo Fiel → Perdido (Preço acima do orçamento)", em: ts(-4, "16:48") },
  { id: "h10", ator: { tipo: "socio", nome: "Mateus" }, acao: "excluiu", entidade: "custo", descricao: "Assinatura duplicada de ferramenta de design", em: ts(-5, "10:30") },
  { id: "h11", ator: { tipo: "agente", nome: "Agente financeiro" }, acao: "executou", entidade: "conciliacao", descricao: "4 entradas conciliadas automaticamente", em: ts(-5, "07:00") },
];

// ---------- Financeiro ----------
export const FATURAMENTO_MESES = [
  { mes: "dez", entradas: 2100, saidas: 1290 },
  { mes: "jan", entradas: 2580, saidas: 1380 },
  { mes: "fev", entradas: 2870, saidas: 1420 },
  { mes: "mar", entradas: 3310, saidas: 1510 },
  { mes: "abr", entradas: 3640, saidas: 1560 },
  { mes: "mai", entradas: 3990, saidas: 1600 },
  { mes: "jun", entradas: 4300, saidas: 1650 },
  { mes: "jul", entradas: 5120, saidas: 1720 },
  { mes: "ago", entradas: 6240, saidas: 2100 },
  { mes: "set", entradas: 7180, saidas: 2380 },
  { mes: "out", entradas: 8350, saidas: 2460 },
  { mes: "nov", entradas: 6890, saidas: 1980 },
];

export type Lancamento = { id: string; data: string; descricao: string; valor: number; tipo: "entrada" | "saida"; conciliadoCom: string | null; categoria?: string };
export const EXTRATO: Lancamento[] = [
  { id: "e1", data: d(0), descricao: "Pix recebido — Clínica Bem Estar (exemplo)", valor: 1900, tipo: "entrada", conciliadoCom: "Parcela 2/2 implantação" },
  { id: "e2", data: d(-1), descricao: "Pix recebido — Auto Peças Central (exemplo)", valor: 340, tipo: "entrada", conciliadoCom: null },
  { id: "e3", data: d(-1), descricao: "Hospedagem e servidores", valor: 189.9, tipo: "saida", conciliadoCom: null, categoria: "Infraestrutura" },
  { id: "e4", data: d(-2), descricao: "Créditos de API de IA", valor: 212.4, tipo: "saida", conciliadoCom: null, categoria: "IA" },
  { id: "e5", data: d(-4), descricao: "Pix recebido — Farmácia Vida Plena (exemplo)", valor: 1600, tipo: "entrada", conciliadoCom: "Parcela 1/2 implantação" },
  { id: "e6", data: d(-5), descricao: "DAS MEI", valor: 76.9, tipo: "saida", conciliadoCom: null, categoria: "Impostos" },
  { id: "e7", data: d(-8), descricao: "Pix recebido — Padaria São José (exemplo)", valor: 290, tipo: "entrada", conciliadoCom: "Mensalidade nov" },
  { id: "e8", data: d(-9), descricao: "Combustível — visitas", valor: 160, tipo: "saida", conciliadoCom: null, categoria: "Deslocamento" },
];

export const CUSTOS_FIXOS = [
  { nome: "Hospedagem e servidores", categoria: "Infraestrutura", valor: 189.9 },
  { nome: "Créditos de IA (média)", categoria: "IA", valor: 240 },
  { nome: "DAS MEI", categoria: "Impostos", valor: 76.9 },
  { nome: "Ferramentas (n8n, design, e-mail)", categoria: "Ferramentas", valor: 168 },
  { nome: "Telefone e internet", categoria: "Operação", valor: 120 },
];

export const MEI = { abertura: "2025-03-01", faturadoNoAno: 61_480 };

/** Mês (AAAA-MM) `n` meses antes ou depois do mês de hoje. */
const mesRel = (n: number) => {
  const [a, m] = H.slice(0, 7).split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const lanc = (id: string, l: Omit<LancamentoManual, "id" | "criadoPor" | "criadoEm" | "contratoId" | "cliente" | "mensalidade" | "comprovante" | "observacoes"> & Partial<LancamentoManual>): LancamentoManual => ({
  id, contratoId: null, cliente: "", mensalidade: null, comprovante: "", observacoes: "", criadoPor: "s-gabriel", criadoEm: `${l.data}T12:00:00-03:00`, ...l,
});
/** Lançamentos manuais fictícios: baixas de mensalidade (uma delas também está no extrato) e uma saída fora do banco. */
export const LANCAMENTOS_DEMO: LancamentoManual[] = [
  lanc("demo-l1", { tipo: "entrada", valor: 290, data: `${mesRel(-2)}-12`, descricao: "Mensalidade — Padaria São José (exemplo)", categoria: "Mensalidade", contratoId: "c1", cliente: "Padaria São José (exemplo)", mensalidade: mesRel(-2) }),
  lanc("demo-l2", { tipo: "entrada", valor: 340, data: `${mesRel(-2)}-05`, descricao: "Mensalidade — Auto Peças Central (exemplo)", categoria: "Mensalidade", contratoId: "c2", cliente: "Auto Peças Central (exemplo)", mensalidade: mesRel(-2) }),
  lanc("demo-l3", { tipo: "entrada", valor: 290, data: d(-8), descricao: "Mensalidade — Padaria São José (exemplo)", categoria: "Mensalidade", contratoId: "c1", cliente: "Padaria São José (exemplo)", mensalidade: mesRel(-1), comprovante: "https://exemplo.test/comprovante-pix" }),
  lanc("demo-l4", { tipo: "saida", valor: 39.9, data: d(-3), descricao: "Renovação de domínio (exemplo)", categoria: "Infraestrutura", comprovante: "https://exemplo.test/recibo-dominio", observacoes: "Pago no cartão pessoal do Gabriel; reembolsar." }),
];

// ---------- Editais ----------
/** Editais da demonstração, no formato do radar (todos fictícios). */
const ed = (id: string, dias: number | null, e: Omit<EditalRadar, "id" | "prazo" | "aberto" | "situacaoPor" | "situacaoEm" | "vistoEm" | "criadoEm" | "situacao" | "analiseEm" | "agendaEm"> & { situacao?: EditalRadar["situacao"] }): EditalRadar => ({
  id, prazo: dias === null ? null : `${d(dias)}T18:00:00-03:00`, aberto: true, situacao: "nova", situacaoPor: null, situacaoEm: null, analiseEm: null, agendaEm: null,
  vistoEm: ts(0, "06:00"), criadoEm: ts(-3, "06:00"), ...e,
});
export const EDITAIS_DEMO: EditalRadar[] = [
  ed("demo-ed-1", 18, { fonte: "fapes", chaveFonte: "90/2026", orgao: "FAPES", titulo: "EDITAL FAPES Nº 90/2026 - STARTUPS DE IA PARA O COMÉRCIO (exemplo)", resumo: "Subvenção para startups e microempresas capixabas com soluções de inteligência artificial e software para o comércio local. Até R$ 80.000,00 por projeto.", link: "https://exemplo.test/fapes", pdfUrl: "https://exemplo.test/fapes/edital-90.pdf", tipo: "subvencao", publico: ["startup", "micro"], uf: "ES", tema: "Inovação", valor: 80000, valorRotulo: "por projeto", situacao: "inscrever" }),
  ed("demo-ed-2", 40, { fonte: "finep", chaveFonte: "demo-2", orgao: "FINEP", titulo: "Programa de aceleração de startups digitais (exemplo)", resumo: "Aceleração com aporte para startups de tecnologias digitais. Orçamento da chamada: R$ 20 milhões.", link: "https://exemplo.test/finep", pdfUrl: null, tipo: "investimento", publico: ["startup"], uf: "BR", tema: "Tecnologias Digitais e Conectividade", valor: 20_000_000, valorRotulo: "orçamento total da chamada" }),
  ed("demo-ed-3", null, { fonte: "fapes", chaveFonte: "91/2026", orgao: "FAPES", titulo: "EDITAL FAPES Nº 91/2026 - DOUTORES EMPREENDEDORES (exemplo)", resumo: "Projetos de P&D conduzidos por doutores vinculados a ICTs do Espírito Santo.", link: "https://exemplo.test/fapes", pdfUrl: "https://exemplo.test/fapes/edital-91.pdf", tipo: "subvencao", publico: [], uf: "ES", tema: "Inovação", valor: null, valorRotulo: null }),
  ed("demo-ed-4", 25, { fonte: "finep", chaveFonte: "demo-4", orgao: "FINEP", titulo: "Pesquisa clínica para hospitais universitários (exemplo)", resumo: "Apoio a ICTs para ensaios clínicos.", link: "https://exemplo.test/finep", pdfUrl: null, tipo: "subvencao", publico: ["ict"], uf: "BR", tema: "Saúde e Ciências da Vida", valor: null, valorRotulo: null }),
  ed("demo-ed-5", 12, { fonte: "bndes", chaveFonte: "cpsi-9/2026", orgao: "BNDES", titulo: "CPSI Nº 009/2026 – Desafio de atendimento com IA (exemplo)", resumo: "Contratação de teste de solução inovadora de inteligência artificial para atendimento digital, com investimento total de até R$ 300 mil.", link: "https://exemplo.test/bndes", pdfUrl: null, tipo: "contratacao", publico: ["startup", "empresa"], uf: "BR", tema: "Contratação de solução inovadora (CPSI)", valor: 300_000, valorRotulo: "orçamento total da chamada" }),
  ed("demo-ed-6", 30, { fonte: "cnpq", chaveFonte: "99/2026", orgao: "CNPq", titulo: "Chamada CNPq Nº 99/2026 - Bolsas de pesquisa (exemplo)", resumo: "Bolsas para pesquisadores com doutorado vinculados a universidades.", link: "https://exemplo.test/cnpq", pdfUrl: "https://exemplo.test/cnpq/chamada-99.pdf", tipo: "subvencao", publico: ["pesquisador", "ict"], uf: "BR", tema: "Pesquisa e inovação", valor: null, valorRotulo: null }),
  ed("demo-ed-7", 12, { fonte: "pncp", chaveFonte: "00000000000191-1-000099/2026", orgao: "Prefeitura Exemplo", titulo: "Desenvolvimento de sistema web de agendamento para a Secretaria de Saúde (exemplo)", resumo: "Contratação de empresa para desenvolvimento de sistema web de agendamento de consultas, com implantação e treinamento. Exclusiva para ME/EPP.\n\nÓrgão: Prefeitura Exemplo (Cidade Exemplo/ES).", link: "https://exemplo.test/pncp", pdfUrl: null, tipo: "licitacao", publico: [], uf: "ES", tema: "Pregão - Eletrônico", valor: 72000, valorRotulo: "valor estimado da contratação" }),
  ed("demo-ed-8", -20, { fonte: "fapes", chaveFonte: "70/2026", orgao: "FAPES", titulo: "EDITAL FAPES Nº 70/2026 - INOVAÇÃO EM SERVIÇOS DIGITAIS (exemplo)", resumo: "Subvenção para micro e pequenas empresas capixabas com projetos de serviços digitais.", link: "https://exemplo.test/fapes", pdfUrl: null, tipo: "subvencao", publico: ["micro", "pequena"], uf: "ES", tema: "Inovação", valor: 60000, valorRotulo: "por projeto", situacao: "avaliacao",
    etapas: [{ situacao: "inscrever", em: ts(-40, "10:00"), por: "s-gabriel" }, { situacao: "enviado", em: ts(-21, "16:30"), por: "s-gabriel" }, { situacao: "avaliacao", em: ts(-10, "09:00"), por: "s-thalis" }],
    resultado: { valorPedido: 58000, valorAprovado: null, nota: "", motivo: "", observacoes: "", dataResultado: d(12), prazoRecurso: null, dataAssinatura: null, contratoId: null } }),
  ed("demo-ed-9", -60, { fonte: "finep", chaveFonte: "demo-9", orgao: "FINEP", titulo: "Chamada de inovação para pequenas empresas (exemplo)", resumo: "Subvenção nacional para projetos de inovação de pequenas empresas.", link: "https://exemplo.test/finep", pdfUrl: null, tipo: "subvencao", publico: ["micro", "pequena"], uf: "BR", tema: "Tecnologias Digitais", valor: 150000, valorRotulo: "por projeto", situacao: "reprovado",
    etapas: [{ situacao: "enviado", em: ts(-61, "11:00"), por: "s-mateus" }, { situacao: "reprovado", em: ts(-15, "14:00"), por: "s-mateus" }],
    resultado: { valorPedido: 120000, valorAprovado: null, nota: "6,1", motivo: "Faltou comprovar parceria com universidade ou ICT, que contava pontos na avaliação técnica.", observacoes: "", dataResultado: null, prazoRecurso: null, dataAssinatura: null, contratoId: null } }),
  ed("demo-ed-10", -30, { fonte: "pncp", chaveFonte: "00000000000191-1-000050/2026", orgao: "Câmara Municipal Exemplo", titulo: "Contratação de chatbot para atendimento ao cidadão (exemplo)", resumo: "Dispensa eletrônica para atendente virtual no WhatsApp da Câmara.\n\nÓrgão: Câmara Municipal Exemplo (Cidade Exemplo/ES).", link: "https://exemplo.test/pncp", pdfUrl: null, tipo: "licitacao", publico: [], uf: "ES", tema: "Dispensa", valor: 18000, valorRotulo: "valor estimado da contratação", situacao: "aprovado",
    etapas: [{ situacao: "enviado", em: ts(-31, "09:00"), por: "s-thalis" }, { situacao: "aprovado", em: ts(-3, "17:00"), por: "s-thalis" }],
    resultado: { valorPedido: 16500, valorAprovado: 16500, nota: "1º lugar", motivo: "", observacoes: "Pedir o empenho antes de começar.", dataResultado: null, prazoRecurso: null, dataAssinatura: d(5), contratoId: null } }),
];

/** Documentos fictícios da GTM (certidões com validades variadas, para a demonstração mostrar os avisos). */
export const DOCUMENTOS_DEMO: DocumentoEmpresa[] = [
  { id: "demo-doc-1", tipo: "cnd_federal", nome: "Certidão federal (Receita e PGFN)", validade: d(64), emitidoEm: d(-116), link: "", observacoes: "", atualizadoEm: ts(-116, "09:00") },
  { id: "demo-doc-2", tipo: "crf_fgts", nome: "Certificado de regularidade do FGTS", validade: d(9), emitidoEm: d(-21), link: "", observacoes: "", atualizadoEm: ts(-21, "09:00") },
  { id: "demo-doc-3", tipo: "cnd_estadual", nome: "Certidão estadual (SEFAZ-ES)", validade: d(120), emitidoEm: d(-60), link: "", observacoes: "", atualizadoEm: ts(-60, "09:00") },
  { id: "demo-doc-4", tipo: "cnd_municipal", nome: "Certidão municipal", validade: d(-2), emitidoEm: d(-92), link: "", observacoes: "Pedir na prefeitura.", atualizadoEm: ts(-92, "09:00") },
  { id: "demo-doc-5", tipo: "ccmei", nome: "CCMEI", validade: null, emitidoEm: null, link: "https://exemplo.test/ccmei.pdf", observacoes: "", atualizadoEm: ts(-30, "09:00") },
];

export const EXECUCOES_DEMO: ExecucaoRadar[] = [
  { fonte: "fapes", ok: true, encontrados: 2, novos: 0, erro: null, criadoEm: ts(0, "06:00") },
  { fonte: "finep", ok: true, encontrados: 2, novos: 1, erro: null, criadoEm: ts(0, "06:00") },
  { fonte: "cnpq", ok: true, encontrados: 1, novos: 0, erro: null, criadoEm: ts(0, "06:00") },
  { fonte: "bndes", ok: true, encontrados: 1, novos: 1, erro: null, criadoEm: ts(0, "06:00") },
  { fonte: "pncp", ok: true, encontrados: 1, novos: 1, erro: null, criadoEm: ts(0, "06:00") },
];

export const PERFIL_GTM = {
  tipo: "MEI — Desenvolvimento de programas de computador sob encomenda",
  abertura: MEI.abertura,
  municipio: "Marilândia, ES",
  socios: ["Gabriel — Tecnologia", "Thalis — Comercial", "Mateus — Financeiro"],
};

// ---------- Projetos, contratos, produtos ----------
export type Projeto = { id: string; nome: string; cliente: string; situacao: "planejado" | "em_andamento" | "em_teste" | "entregue" | "pausado"; donoId: string; prazo: string; repositorio: string; tarefas: { feitas: number; total: number } };
export const PROJETOS: Projeto[] = [
  { id: "p1", nome: "Agente de agendamento", cliente: "Clínica Bem Estar (exemplo)", situacao: "em_andamento", donoId: "s-gabriel", prazo: d(4), repositorio: "github.com/exemplo/agendamento", tarefas: { feitas: 7, total: 11 } },
  { id: "p2", nome: "Catálogo no WhatsApp", cliente: "Loja Estilo Vivo (exemplo)", situacao: "em_teste", donoId: "s-gabriel", prazo: d(1), repositorio: "github.com/exemplo/catalogo", tarefas: { feitas: 9, total: 10 } },
  { id: "p3", nome: "Atendente + estoque", cliente: "Farmácia Vida Plena (exemplo)", situacao: "planejado", donoId: "s-mateus", prazo: d(21), repositorio: "", tarefas: { feitas: 0, total: 14 } },
  { id: "p4", nome: "Atendente WhatsApp", cliente: "Padaria São José (exemplo)", situacao: "entregue", donoId: "s-thalis", prazo: d(-58), repositorio: "github.com/exemplo/padaria", tarefas: { feitas: 8, total: 8 } },
  { id: "p5", nome: "Respostas automáticas v2", cliente: "Auto Peças Central (exemplo)", situacao: "pausado", donoId: "s-mateus", prazo: d(-3), repositorio: "github.com/exemplo/autopecas", tarefas: { feitas: 3, total: 6 } },
];

/** Dados cadastrais fictícios (o CNPJ é o de teste usado em documentação, não é da GTM). */
export const EMPRESA_DEMO = {
  razaoSocial: "GTM Soluções Digitais (exemplo)",
  nomeFantasia: "GTM Soluções",
  cnpj: "11.222.333/0001-81",
  email: "contato@exemplo.test",
  telefone: "(27) 99999-0000",
  endereco: "Rua de Exemplo, 100 — Centro",
  municipio: "Marilândia, ES",
  site: "gtm.exemplo.test",
  chavePix: "contato@exemplo.test",
  abertura: MEI.abertura,
  instagram: "https://www.instagram.com/exemplo.test",
  cep: "00000-000",
  titular: "Sócio de Exemplo",
  atividadePrincipal: "0000-0/00 — Atividade de exemplo",
  atividadesSecundarias: "0000-0/01 — Atividade secundária de exemplo",
  capitalSocial: "R$ 1.000,00",
};

export type Contrato = { id: string; cliente: string; produto: string; inicio: string; fim: string; valorMensal: number; assinado: boolean };
export const CONTRATOS: Contrato[] = [
  { id: "c1", cliente: "Padaria São José (exemplo)", produto: "Atendente WhatsApp", inicio: d(-340), fim: d(25), valorMensal: 290, assinado: true },
  { id: "c2", cliente: "Auto Peças Central (exemplo)", produto: "Atendente WhatsApp + Estoque", inicio: d(-95), fim: d(270), valorMensal: 340, assinado: true },
  { id: "c3", cliente: "Clínica Bem Estar (exemplo)", produto: "Agente de agendamento", inicio: d(-6), fim: d(359), valorMensal: 490, assinado: true },
  { id: "c4", cliente: "Farmácia Vida Plena (exemplo)", produto: "Atendente WhatsApp + Estoque", inicio: d(3), fim: d(368), valorMensal: 450, assinado: false },
];

export type Produto = { id: string; nome: string; descricao: string; implantacao: number; mensalidade: number; clientesAtivos: number };
export const PRODUTOS: Produto[] = [
  { id: "pr1", nome: "Atendente WhatsApp", descricao: "Responde dúvidas, horários e pedidos 24h com IA", implantacao: 1900, mensalidade: 290, clientesAtivos: 1 },
  { id: "pr2", nome: "Atendente + Estoque", descricao: "Atendente integrado ao estoque e ao caixa", implantacao: 2600, mensalidade: 390, clientesAtivos: 2 },
  { id: "pr3", nome: "Agente de agendamento", descricao: "Agenda, confirma e remarca consultas sozinho", implantacao: 3500, mensalidade: 490, clientesAtivos: 2 },
  { id: "pr4", nome: "Catálogo inteligente", descricao: "Catálogo no WhatsApp com busca por foto e preço", implantacao: 2200, mensalidade: 320, clientesAtivos: 1 },
];

// ---------- Agenda ----------
export type Evento = { id: string; titulo: string; data: string; inicio: string; fim: string; socioId: string; tipo: "visita" | "proximo_passo" | "edital" | "reuniao"; link?: string };
export const EVENTOS: Evento[] = [
  { id: "ev1", titulo: "Visita — Clínica Sorriso Leve", data: d(0), inicio: "14:00", fim: "15:30", socioId: "s-thalis", tipo: "visita" },
  { id: "ev2", titulo: "Reunião semanal dos sócios", data: d(0), inicio: "08:00", fim: "09:00", socioId: "s-gabriel", tipo: "reuniao" },
  { id: "ev3", titulo: "Entrega catálogo — Estilo Vivo", data: d(1), inicio: "10:00", fim: "11:00", socioId: "s-gabriel", tipo: "proximo_passo" },
  { id: "ev4", titulo: "Assinar contrato — Farmácia", data: d(1), inicio: "16:00", fim: "16:45", socioId: "s-mateus", tipo: "proximo_passo" },
  { id: "ev5", titulo: "Proposta — Academia Movimento", data: d(2), inicio: "09:30", fim: "10:30", socioId: "s-thalis", tipo: "proximo_passo" },
  { id: "ev6", titulo: "Levantamento — Mercadinho", data: d(2), inicio: "15:00", fim: "17:00", socioId: "s-gabriel", tipo: "visita" },
  { id: "ev7", titulo: "Prazo — Chamada 03/2026", data: d(6), inicio: "18:00", fim: "18:30", socioId: "s-mateus", tipo: "edital" },
  { id: "ev8", titulo: "Revisão — Padaria São José", data: d(6), inicio: "11:00", fim: "11:45", socioId: "s-thalis", tipo: "proximo_passo" },
  { id: "ev9", titulo: "Prazo — Edital 14/2026", data: d(18), inicio: "18:00", fim: "18:30", socioId: "s-mateus", tipo: "edital" },
  { id: "ev10", titulo: "Ajustes — Auto Peças", data: d(9), inicio: "14:00", fim: "15:00", socioId: "s-mateus", tipo: "proximo_passo" },
  { id: "ev11", titulo: "Agente de agendamento — entrega", data: d(4), inicio: "10:00", fim: "11:30", socioId: "s-gabriel", tipo: "proximo_passo" },
];

// ---------- Automação ----------
export type Aprovacao = { id: string; agente: string; titulo: string; conteudo: string; contexto: string; criadaEm: string };
export const APROVACOES: Aprovacao[] = [
  { id: "a1", agente: "Agente de follow-up", titulo: "Mensagem de retorno — Restaurante Sabor da Serra", contexto: "Proposta enviada há 8 dias sem resposta", conteudo: "Olá! Tudo bem? Passando para saber se conseguiu olhar a proposta do atendente no WhatsApp. Posso tirar alguma dúvida ou ajustar algo?", criadaEm: ts(0, "08:30") },
  { id: "a2", agente: "Agente financeiro", titulo: "Lembrete de pagamento — Auto Peças Central", contexto: "Mensalidade vencida há 3 dias", conteudo: "Oi! Lembrando que a mensalidade de R$ 340,00 venceu. Segue a chave Pix para facilitar. Qualquer coisa, estamos à disposição.", criadaEm: ts(0, "07:05") },
  { id: "a3", agente: "Radar de editais", titulo: "Incluir na triagem — Chamada de inovação municipal", contexto: "Novo edital encontrado na página monitorada", conteudo: "Edital de R$ 30.000 para soluções digitais em municípios do noroeste do ES. Prazo em 22 dias.", criadaEm: ts(-1, "06:00") },
];

export type Agente = { id: string; nome: string; situacao: "ativo" | "pausado" | "erro"; gatilho: string; ultimaExecucao: string; custoMes: number; teto: number };
export const AGENTES: Agente[] = [
  { id: "ag1", nome: "Agente de follow-up", situacao: "ativo", gatilho: "Diário, 08:00", ultimaExecucao: ts(0, "08:00"), custoMes: 18.4, teto: 40 },
  { id: "ag2", nome: "Agente financeiro", situacao: "ativo", gatilho: "Pix recebido + diário 07:00", ultimaExecucao: ts(0, "07:00"), custoMes: 9.7, teto: 30 },
  { id: "ag3", nome: "Radar de editais", situacao: "ativo", gatilho: "Semanal, segunda 06:00", ultimaExecucao: ts(-2, "06:00"), custoMes: 31.2, teto: 35 },
  { id: "ag4", nome: "Leitor de editais", situacao: "pausado", gatilho: "Novo PDF na triagem", ultimaExecucao: ts(-6, "13:20"), custoMes: 12.1, teto: 60 },
  { id: "ag5", nome: "Resumo de diagnóstico", situacao: "erro", gatilho: "Diagnóstico concluído", ultimaExecucao: ts(-1, "15:02"), custoMes: 4.3, teto: 25 },
];

// ---------- Análise ----------
export const ANALISE = {
  conversao: [
    { etapa: "Lead", total: 48 },
    { etapa: "Visita", total: 31 },
    { etapa: "Proposta", total: 19 },
    { etapa: "Fechado", total: 9 },
  ],
  tempoMedio: [
    { etapa: "Lead", dias: 5 },
    { etapa: "Visita", dias: 7 },
    { etapa: "Proposta", dias: 11 },
    { etapa: "Fechado", dias: 4 },
    { etapa: "Em desenv.", dias: 18 },
  ],
  origem: [
    { origem: "Indicação", total: 17 },
    { origem: "Instagram", total: 12 },
    { origem: "Visita espontânea", total: 8 },
    { origem: "Evento", total: 6 },
    { origem: "Google", total: 5 },
  ],
  segmento: [
    { segmento: "Clínica", total: 11 },
    { segmento: "Padaria", total: 9 },
    { segmento: "Mercado", total: 8 },
    { segmento: "Restaurante", total: 7 },
    { segmento: "Oficina", total: 7 },
    { segmento: "Outros", total: 6 },
  ],
  motivosPerda: [
    { motivo: "Preço acima do orçamento", total: 6 },
    { motivo: "Sem urgência agora", total: 5 },
    { motivo: "Sem resposta após proposta", total: 4 },
    { motivo: "Escolheu concorrente", total: 2 },
    { motivo: "Decisor não aprovou", total: 2 },
  ],
  calibracao: [
    { faixa: "0–44 (Frio)", leads: 14, fecharam: 1 },
    { faixa: "45–69 (Morno)", leads: 18, fecharam: 3 },
    { faixa: "70–100 (Quente)", leads: 16, fecharam: 5 },
  ],
};

// ---------- Chat interno ----------
export const MENSAGENS_DEMO = [
  { id: "msg1", autorId: "s-thalis", texto: "Bom dia! Fechei a visita na Clínica Sorriso Leve para hoje às 14h.", apagada: false, em: ts(0, "08:12") },
  { id: "msg2", autorId: "s-gabriel", texto: "Boa! Levo o tablet com a demo do agente de agendamento.", apagada: false, em: ts(0, "08:15") },
  { id: "msg3", autorId: "s-mateus", texto: "A certidão do FGTS vence em 9 dias. Renovo hoje à tarde antes de enviar o edital.", apagada: false, em: ts(0, "08:40") },
  { id: "msg4", autorId: "s-thalis", texto: "Perfeito. A proposta da Academia Movimento sai amanhã cedo.", apagada: false, em: ts(0, "08:42") },
];

// ---------- Relatórios da Muse (fictícios) ----------
const rel = (id: string, dias: number, turno: RelatorioMuse["turno"], tipo: RelatorioMuse["tipo"], resumo: string, itens: RelatorioMuse["itens"], metricas: Record<string, number>, lido = false): RelatorioMuse => ({
  id, data: d(dias), turno, tipo, resumo, itens, metricas, lido, lidoPor: lido ? "thalis@exemplo.test" : null, atualizadoEm: ts(dias, turno === "manha" ? "09:04" : "16:03"),
});
const item = (titulo: string, extra: Partial<RelatorioMuse["itens"][number]> = {}): RelatorioMuse["itens"][number] => ({
  titulo, categoria: null, prioridade: null, resumo: null, link: null, quando: null, status: null, rascunho: null, metricas: null, ...extra,
});
export const MUSE_DEMO: RelatorioMuse[] = [
  rel("mu1", 0, "manha", "email", "Três e-mails pedem resposta hoje; um é de cliente esperando orçamento há 2 dias.", [
    item("Orçamento do atendente — Padaria São José (exemplo)", { categoria: "cliente", prioridade: "alta", status: "sem resposta há 2 dias", resumo: "A dona pediu o valor do plano com agenda integrada.", rascunho: "Olá! Segue o valor do plano com agenda integrada. Posso passar aí amanhã para mostrar?" }),
    item("Edital de inovação municipal (exemplo)", { categoria: "edital", prioridade: "alta", resumo: "Prazo de envio termina na sexta. Pede certidão do FGTS atualizada." }),
    item("Boleto do provedor de hospedagem (exemplo)", { categoria: "cobranca", prioridade: "media", resumo: "Vence em 5 dias." }),
    item("Newsletter de fornecedor (exemplo)", { categoria: "fornecedor", prioridade: "baixa" }),
  ], { recebidos: 12, sem_resposta: 3, clientes: 1, editais: 1 }),
  rel("mu2", 0, "manha", "postagens", "Dois posts agendados para hoje e um publicado ontem à noite.", [
    item("Instagram — feed (exemplo)", { status: "agendado", quando: `${d(0)}T12:00:00-03:00`, resumo: "Carrossel: 3 sinais de que seu comércio perde clientes no WhatsApp." }),
    item("Facebook — página (exemplo)", { status: "publicado", quando: `${d(-1)}T19:30:00-03:00`, link: "https://exemplo.test/post/1" }),
  ], { agendados: 2, publicados: 1, falhas: 0 }),
  rel("mu3", 0, "manha", "redes", "Alcance subiu 18% em relação a ontem, puxado pelo carrossel de dicas.", [
    item("Instagram", { categoria: "instagram", metricas: { alcance: 1240, curtidas: 86, seguidores_novos: 7 } }),
    item("Facebook", { categoria: "facebook", metricas: { alcance: 310, curtidas: 12 } }),
    item("Comentário sem resposta no carrossel (exemplo)", { categoria: "pede resposta", prioridade: "media", resumo: "Pergunta se o atendente funciona aos domingos." }),
  ], { alcance: 1550, curtidas: 98, comentarios: 9, seguidores_novos: 7 }),
  rel("mu4", 0, "manha", "anuncios", "Uma campanha ativa e uma nova aguardando aprovação.", [
    item("Campanha: Atendente para clínicas (exemplo)", { status: "ativa", metricas: { gasto: 18.4, cliques: 41, ctr: 1.8, custo_por_resultado: 6.13 } }),
    item("Campanha: Pet shops da região (exemplo)", { status: "aguardando aprovação", prioridade: "alta", resumo: "Público: donos de pet shop num raio de 15 km. Verba diária R$ 15 por 7 dias.", link: "https://exemplo.test/criativo/2" }),
  ], { gasto: 18.4, impressoes: 2280, cliques: 41, ctr: 1.8, cpc: 0.45 }),
  rel("mu5", 0, "manha", "sugestoes", "Três ideias de post para a semana, a primeira ligada ao carrossel que foi bem ontem.", [
    item("Antes e depois do atendimento (exemplo)", { categoria: "instagram", prioridade: "alta", resumo: "Continua o assunto do carrossel de ontem, que teve o maior alcance da semana.", quando: `${d(1)}T12:00:00-03:00`, link: "https://exemplo.test/arte/antes-depois.png", rascunho: "Antes: cliente esperando resposta por horas.\nDepois: resposta em segundos, até de madrugada.\n\nÉ isso que o atendente da GTM faz pelo seu comércio. Fale com a gente!" }),
    item("Bastidores de uma implantação (exemplo)", { categoria: "facebook", prioridade: "media", resumo: "Mostra a equipe configurando o atendente numa padaria. Gera confiança.", rascunho: "Hoje foi dia de implantar o atendente numa padaria da cidade. Em duas horas ele já respondia os pedidos de encomenda." }),
    item("Dica rápida: horário de pico no WhatsApp (exemplo)", { prioridade: "baixa", rascunho: "Seu WhatsApp recebe mais mensagens entre 11h e 13h? Esse é o horário em que mais clientes desistem de esperar." }),
  ], {}),
  rel("mu6", -1, "tarde", "email", "Nada novo.", [], {}, true),
  rel("mu7", -1, "tarde", "redes", "Movimento normal à tarde.", [], { alcance: 1310, curtidas: 74, comentarios: 6, seguidores_novos: 4 }, true),
  // Envios anteriores, só para as tendências da demonstração terem pontos.
  ...([
    [-1, "manha", 1180, 70, 5, 3, 21.0, 2050, 33, 1.6, 0.64, 10, 4],
    [-2, "tarde", 960, 52, 4, 2, 19.5, 1900, 30, 1.6, 0.65, 8, 2],
    [-2, "manha", 1040, 61, 3, 5, 17.8, 1720, 24, 1.4, 0.74, 14, 5],
    [-3, "tarde", 870, 44, 2, 1, 16.2, 1600, 21, 1.3, 0.77, 9, 3],
    [-3, "manha", 790, 38, 2, 2, 15.0, 1450, 18, 1.2, 0.83, 11, 4],
  ] as const).flatMap(([dia, turno, alcance, curtidas, comentarios, seguidores_novos, gasto, impressoes, cliques, ctr, cpc, recebidos, sem_resposta], i) => [
    rel(`mh${i}r`, dia, turno, "redes", "Movimento normal.", [], { alcance, curtidas, comentarios, seguidores_novos }, true),
    rel(`mh${i}a`, dia, turno, "anuncios", "Campanha rodando dentro da verba.", [], { gasto, impressoes, cliques, ctr, cpc }, true),
    rel(`mh${i}e`, dia, turno, "email", "Caixa em dia.", [], { recebidos, sem_resposta, clientes: 1, editais: 0 }, true),
  ]),
];

export const POSTS_DEMO: import("../regras/muse").Post[] = [
  { id: "po1", rede: "instagram", destino: "@gtm.exemplo", texto: "3 sinais de que seu comércio perde clientes no WhatsApp (exemplo).", midiaUrl: "https://exemplo.test/arte/carrossel.png", tipoMidia: "carrossel", turno: "tarde", data: d(0), status: "pending", postUrl: null, publicadoEm: null, erro: null, criadoEm: ts(-1, "15:00") },
  { id: "po2", rede: "facebook", destino: "Página GTM (exemplo)", texto: "Como funciona o atendente da GTM em 30 segundos (exemplo).", midiaUrl: null, tipoMidia: null, turno: "tarde", data: d(-1), status: "published", postUrl: "https://exemplo.test/post/1", publicadoEm: ts(-1, "19:30"), erro: null, criadoEm: ts(-2, "10:00") },
  { id: "po3", rede: "facebook", destino: "Grupo Comerciantes da Região (exemplo)", texto: "Convite para a demonstração gratuita (exemplo).", midiaUrl: null, tipoMidia: null, turno: "manha", data: d(-2), status: "failed", postUrl: null, publicadoEm: null, erro: "O grupo exige aprovação do administrador.", criadoEm: ts(-3, "10:00") },
];
