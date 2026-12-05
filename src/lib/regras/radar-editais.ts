// Busca de editais: formato comum das fontes, leitura de texto (valores e prazos) e encaixe com o perfil da GTM.
// Tudo aqui é puro (sem rede nem banco) e tem testes em radar-editais.test.ts.
import { z } from "zod";
import type { AnaliseSalva } from "./analise-edital";
import type { DadosEmpresa } from "./empresa";

export const FONTES_EDITAIS = ["fapes", "finep", "cnpq", "bndes", "pncp"] as const;
export type FonteEdital = (typeof FONTES_EDITAIS)[number];
export const NOME_FONTE: Record<FonteEdital, string> = { fapes: "FAPES", finep: "FINEP", cnpq: "CNPq", bndes: "BNDES", pncp: "PNCP" };

/**
 * Subvenção = dinheiro sem devolução; crédito = financiamento a devolver; investimento = aporte/aceleração;
 * contratação = o órgão compra o teste ou o desenvolvimento de uma solução inovadora (CPSI, Lei Complementar 182/2021);
 * licitação = compra pública comum (pregão, dispensa, concorrência), em que a GTM vende ao governo.
 */
export const TIPOS_EDITAL = ["subvencao", "investimento", "contratacao", "licitacao", "credito", "premio", "outro"] as const;
export type TipoEdital = (typeof TIPOS_EDITAL)[number];
export const NOME_TIPO_EDITAL: Record<TipoEdital, string> = {
  subvencao: "Subvenção",
  investimento: "Investimento e aceleração",
  contratacao: "Contratação de solução",
  licitacao: "Licitação",
  credito: "Crédito",
  premio: "Prêmio e apoio",
  outro: "Outro",
};

/** Público-alvo normalizado (cada fonte traduz os seus códigos para estes). */
export const PUBLICOS = ["startup", "micro", "pequena", "media", "grande", "empresa", "ict", "cooperativa", "fundos", "pesquisador", "pessoa_fisica"] as const;
export type PublicoEdital = (typeof PUBLICOS)[number];
export const NOME_PUBLICO: Record<PublicoEdital, string> = {
  startup: "Startups",
  micro: "Microempresas",
  pequena: "Pequenas empresas",
  media: "Médias empresas",
  grande: "Grandes empresas",
  empresa: "Empresas",
  ict: "ICTs e universidades",
  cooperativa: "Cooperativas",
  fundos: "Fundos de investimento",
  pesquisador: "Pesquisadores",
  pessoa_fisica: "Pessoas físicas",
};

/** O que uma fonte devolve para cada edital aberto que encontrou. */
export type EditalEncontrado = {
  fonte: FonteEdital;
  chaveFonte: string;
  orgao: string;
  titulo: string;
  resumo: string;
  link: string;
  pdfUrl: string | null;
  tipo: TipoEdital;
  publico: PublicoEdital[];
  /** "BR" para nacional, sigla do estado para estadual, null quando a fonte não diz. */
  uf: string | null;
  tema: string | null;
  /** ISO com fuso; null quando a fonte não publica o prazo na lista. */
  prazo: string | null;
  valor: number | null;
  valorRotulo: string | null;
};

/** Antes da inscrição (decisão dos sócios) e depois dela (acompanhamento do resultado). */
export const SITUACOES_EDITAL = ["nova", "acompanhando", "inscrever", "enviado", "avaliacao", "aprovado", "reprovado", "contratado", "descartado"] as const;
export type SituacaoEdital = (typeof SITUACOES_EDITAL)[number];
export const NOME_SITUACAO_EDITAL: Record<SituacaoEdital, string> = {
  nova: "Nova",
  acompanhando: "Acompanhando",
  inscrever: "Vamos nos inscrever",
  enviado: "Inscrição enviada",
  avaliacao: "Em avaliação",
  aprovado: "Aprovado",
  reprovado: "Não aprovado",
  contratado: "Contratado",
  descartado: "Descartado",
};

/** Edital guardado no banco, como as telas recebem. */
export type EditalRadar = EditalEncontrado & {
  id: string;
  aberto: boolean;
  situacao: SituacaoEdital;
  situacaoPor: string | null;
  situacaoEm: string | null;
  vistoEm: string;
  criadoEm: string;
  /** Quando a análise completa foi feita; o conteúdo só vem na ficha (campo analise). */
  analiseEm: string | null;
  analise?: AnaliseSalva | null;
  /** Quando os prazos foram lançados na Agenda. */
  agendaEm: string | null;
  /** Cada mudança de situação, da mais antiga para a mais nova. */
  etapas?: EtapaEdital[];
  /** Resultado registrado depois da inscrição (valores, nota, motivo, datas da fase seguinte). */
  resultado?: ResultadoEdital | null;
};

export type EtapaEdital = { situacao: SituacaoEdital; em: string; por: string | null };
export type ResultadoEdital = {
  /** Quanto a GTM pediu (fomento) ou ofertou (licitação). */
  valorPedido: number | null;
  /** Quanto foi aprovado ou adjudicado. */
  valorAprovado: number | null;
  nota: string;
  motivo: string;
  observacoes: string;
  /** Datas da fase seguinte (AAAA-MM-DD), que podem ir para a Agenda. */
  dataResultado: string | null;
  prazoRecurso: string | null;
  dataAssinatura: string | null;
  /** Contrato criado em Nossa empresa a partir deste edital. */
  contratoId: string | null;
};

export type ExecucaoRadar = { fonte: FonteEdital; ok: boolean; encontrados: number; novos: number; erro: string | null; criadoEm: string };

export const esquemaSituacaoEdital = z.object({ id: z.string().uuid().or(z.string().regex(/^demo-[\w-]+$/)), situacao: z.enum(SITUACOES_EDITAL) });

/* ---------------- Texto ---------------- */
const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ordm: "º", ordf: "ª" };

/** Decodifica entidades HTML (&#xE7;, &#231;, &amp;…) e normaliza espaços. */
export function textoLimpo(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

/** Minúsculas e sem acentos, para comparar palavras. */
export const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** "R$ 1.234.567,89" → 1234567.89; "R$ 12 milhões" → 12000000; "R$ 1,5 mil" → 1500. */
export function lerReais(s: string): number | null {
  const m = s.match(/R\$\s*([\d.]+(?:,\d{1,2})?)(\s*(?:bilh\S*|milh\S*|mil\b))?/i);
  if (!m) return null;
  const base = Number(m[1]!.replace(/\./g, "").replace(",", "."));
  const escala = semAcento(m[2] ?? "").trim();
  const fator = escala.startsWith("bilh") ? 1e9 : escala.startsWith("milh") ? 1e6 : escala === "mil" ? 1e3 : 1;
  const n = base * fator;
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Procura o valor no texto: por projeto primeiro, senão o orçamento da chamada. */
export function lerValor(texto: string): { valor: number; rotulo: string } | null {
  const t = texto.replace(/\s+/g, " ");
  const porProjeto = t.match(/(?:at[ée]|limite de|m[áa]ximo de)\s+R\$\s*[\d.]+(?:,\d{1,2})?(?:\s*(?:milh\S*|mil\b))?[^.;]{0,40}?por (?:projeto|proposta|empresa)/i);
  if (porProjeto) {
    const v = lerReais(porProjeto[0]);
    if (v) return { valor: v, rotulo: "por projeto" };
  }
  const orcamento = t.match(/(?:or[çc]amento|valor global|valor total|recursos? (?:de|no valor de))[^R]{0,40}R\$\s*[\d.]+(?:,\d{1,2})?(?:\s*(?:bilh\S*|milh\S*|mil\b))?/i);
  if (orcamento) {
    const v = lerReais(orcamento[0]);
    if (v) return { valor: v, rotulo: "orçamento total da chamada" };
  }
  return null;
}

/** Procura "até 15/01/2027" (ou "prazo … 15/01/2027") no texto e devolve a data às 23:59 de Brasília. */
export function lerPrazo(texto: string): string | null {
  const m = texto.match(/(?:at[ée]|prazo[^0-9]{0,60}?|data[- ]limite[^0-9]{0,40}?)\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  if (!m) return null;
  const [, d, mes, a] = m;
  const iso = `${a}-${mes}-${d}T23:59:00-03:00`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

/* ---------------- Encaixe com o perfil da GTM ---------------- */
export type PerfilEncaixe = {
  /** Porte atual. A GTM é MEI: ajuste aqui quando mudar de porte. */
  porte: "mei" | "micro" | "pequena";
  uf: string;
  /** Palavras que indicam afinidade direta com o que a GTM faz (sem acento, minúsculas). */
  interesses: string[];
  /** Palavras amplas, presentes em quase todo edital de inovação: sozinhas não bastam para "Encaixa". */
  genericos: string[];
  /** Data de abertura do CNPJ (para editais que pedem tempo mínimo). */
  abertura: string | null;
};

export const PERFIL_GTM_PADRAO: PerfilEncaixe = {
  porte: "mei",
  uf: "ES",
  interesses: [
    "inteligencia artificial", " ia ", "software", "digital", "automacao", "atendimento", "startup",
    " tic ", "tecnologia da informacao", "comercio", "varejo", "pequenos negocios", "chatbot", "aplicativo",
  ],
  genericos: ["inovacao", "inovador", "empreendedor", "tecnologic", "servicos"],
  abertura: null,
};

/** Perfil do encaixe: o padrão da GTM com a data de abertura do cadastro em Nossa empresa. */
export function perfilDaEmpresa(empresa: Pick<DadosEmpresa, "abertura">): PerfilEncaixe {
  return { ...PERFIL_GTM_PADRAO, abertura: empresa.abertura || null };
}

export type NivelEncaixe = "encaixa" | "talvez" | "nao";
export type MotivoEncaixe = { tipo: "bom" | "atencao" | "impeditivo"; texto: string };
export type Encaixe = { nivel: NivelEncaixe; motivos: MotivoEncaixe[] };
export const NOME_ENCAIXE: Record<NivelEncaixe, string> = { encaixa: "Encaixa", talvez: "Talvez", nao: "Não encaixa" };

/** Temas em que a GTM (software e IA para comércio e serviços) dificilmente entra sozinha. */
const TEMAS_DISTANTES: [RegExp, string][] = [
  [/\b(ensaios? clinicos?|pesquisa clinica|farmac|vacina)/, "saúde clínica"],
  [/\b(mineracao|mineral|siderurg|petroleo)/, "mineração e petróleo"],
  [/\b(defesa|militar|aeroespacial)/, "defesa e espaço"],
  [/\b(semicondutor)/, "semicondutores"],
  [/\b(agricultura familiar|agropecuar|pecuaria)/, "agropecuária"],
  [/\b(biorrefino|biocombust)/, "bioenergia"],
];

/**
 * Diz se o edital encaixa no perfil da GTM, sempre com os motivos em texto.
 * Impeditivo derruba para "Não encaixa"; ponto de atenção deixa em "Talvez";
 * "Encaixa" pede afinidade de tema e público que inclua empresa pequena ou startup.
 */
export function avaliarEncaixe(e: Pick<EditalEncontrado, "titulo" | "resumo" | "publico" | "uf" | "prazo" | "tipo" | "tema"> & { valor?: number | null }, perfil: PerfilEncaixe, agora = new Date()): Encaixe {
  if (e.tipo === "licitacao") return avaliarLicitacao(e, perfil, agora);
  const motivos: MotivoEncaixe[] = [];
  const texto = ` ${semAcento(`${e.titulo} ${e.resumo} ${e.tema ?? ""}`)} `;
  const pub = new Set(e.publico);

  // Prazo
  if (e.prazo && Date.parse(e.prazo) < agora.getTime()) motivos.push({ tipo: "impeditivo", texto: "Prazo de inscrição já passou." });

  // Região
  if (e.uf && e.uf !== "BR" && e.uf !== perfil.uf) motivos.push({ tipo: "impeditivo", texto: `Restrito a ${e.uf}; a GTM tem sede no ${perfil.uf}.` });
  else if (e.uf === perfil.uf) motivos.push({ tipo: "bom", texto: `Edital do ${perfil.uf}, onde a GTM tem sede.` });
  else if (e.uf === "BR") motivos.push({ tipo: "bom", texto: "Aberto para todo o Brasil." });

  // Público
  const empresasPequenas = pub.has("startup") || pub.has("micro") || pub.has("pequena") || pub.has("empresa");
  const soInstituicoes = pub.size > 0 && !empresasPequenas && !pub.has("media") && !pub.has("grande");
  if (soInstituicoes) {
    const nomes = [...pub].map((p) => NOME_PUBLICO[p].toLowerCase()).join(", ");
    motivos.push({ tipo: "impeditivo", texto: `Público-alvo: ${nomes}. A GTM não se enquadra.` });
  } else if (pub.size > 0 && !empresasPequenas) {
    motivos.push({ tipo: "impeditivo", texto: "Só para médias e grandes empresas." });
  } else if (pub.has("startup") || pub.has("micro")) {
    motivos.push({ tipo: "bom", texto: pub.has("startup") ? "Aceita startups." : "Aceita microempresas." });
  } else if (pub.has("pequena") || pub.has("empresa")) {
    motivos.push({ tipo: "atencao", texto: "Aceita empresas, mas o porte mínimo precisa ser conferido no edital." });
  } else if (pub.size === 0) {
    motivos.push({ tipo: "atencao", texto: "A fonte não informa o público-alvo: conferir no edital." });
  }

  // Exigências que costumam excluir a GTM
  if (/\b(vedad[ao]s?|nao poderao participar|nao podem participar|exceto|exclusive)[^.]{0,80}\b(mei|microempreendedor(es)? individua(l|is))\b/.test(texto)) {
    motivos.push({ tipo: "impeditivo", texto: "O texto exclui MEI." });
  } else if (perfil.porte === "mei" && /\b(mei|microempreendedor(es)? individua(l|is))\b/.test(texto)) {
    motivos.push({ tipo: "bom", texto: "Cita MEI entre os participantes." });
  }
  if (/\b(selecao de gestor|gestor(es)? de fundo|fundos? de investimento em participac)/.test(texto)) {
    motivos.push({ tipo: "impeditivo", texto: "Seleção de gestores de fundo, não de empresas." });
  }
  if (/\bdoutor(es|as?)?\b|\bdoutorado\b/.test(texto)) motivos.push({ tipo: "atencao", texto: "Pede pesquisador com doutorado na equipe." });
  if (/\b(icts?|instituic(ao|oes) cientific|universidade)/.test(texto) && !soInstituicoes) {
    motivos.push({ tipo: "atencao", texto: "Pode exigir parceria com universidade ou ICT." });
  }
  if (/\b(liderad[oa]s? por mulheres|mulheres empreendedoras|empreendedoras|mulheres inovadoras|elas inovam)/.test(texto)) {
    motivos.push({ tipo: "atencao", texto: "Voltado a negócios liderados por mulheres." });
  }
  if (/contrapartida financeira/.test(texto)) motivos.push({ tipo: "atencao", texto: "Pede contrapartida financeira." });
  if (e.tipo === "credito") motivos.push({ tipo: "atencao", texto: "É crédito: o valor precisa ser devolvido." });

  // Tema
  const palavras = ` ${texto.replace(/[^a-z0-9]+/g, " ")} `;
  const afinidades = perfil.interesses.filter((p) => palavras.includes(p));
  const amplas = perfil.genericos.filter((p) => palavras.includes(p));
  const distante = TEMAS_DISTANTES.find(([re]) => re.test(texto));
  if (afinidades.length > 0) motivos.push({ tipo: "bom", texto: `Tema próximo da GTM (${afinidades.slice(0, 3).map((a) => a.trim()).join(", ")}).` });
  else if (distante) motivos.push({ tipo: "atencao", texto: `Tema distante da GTM (${distante[1]}).` });
  else if (amplas.length > 0) motivos.push({ tipo: "atencao", texto: "Tema amplo de inovação: conferir se cabe software ou IA." });
  else motivos.push({ tipo: "atencao", texto: "Tema sem relação clara com software ou IA." });

  if (e.tipo === "subvencao") motivos.push({ tipo: "bom", texto: "Subvenção: recurso sem devolução." });
  if (e.tipo === "investimento") motivos.push({ tipo: "bom", texto: "Investimento ou aceleração." });
  if (e.tipo === "contratacao") motivos.push({ tipo: "bom", texto: "Contratação de solução inovadora: o órgão paga pelo teste ou desenvolvimento." });
  if (e.tipo === "contratacao" && !e.prazo) motivos.push({ tipo: "atencao", texto: "Desafio em andamento sem prazo na lista: confira no link se ainda recebe propostas." });

  const nivel: NivelEncaixe = motivos.some((m) => m.tipo === "impeditivo") ? "nao" : motivos.some((m) => m.tipo === "atencao") ? "talvez" : "encaixa";
  const ordem = { impeditivo: 0, atencao: 1, bom: 2 };
  return { nivel, motivos: motivos.sort((a, b) => ordem[a.tipo] - ordem[b.tipo]) };
}

/** Até este valor, a Lei Complementar 123 (art. 48, I) manda reservar a disputa a ME e EPP. */
export const LIMITE_EXCLUSIVO_ME = 80_000;
/** Acima disto, a licitação costuma pedir atestados de obras parecidas, garantias e equipe grande. */
const VALOR_ALTO = 1_500_000;

/**
 * Encaixe de uma licitação (a GTM como fornecedora): tema de software sob medida, modalidade,
 * valor, região e exclusividade para ME/EPP. Compra de licença pronta ou equipamento pede atenção (seria revenda).
 */
function avaliarLicitacao(e: Pick<EditalEncontrado, "titulo" | "resumo" | "uf" | "prazo" | "tema"> & { valor?: number | null }, perfil: PerfilEncaixe, agora: Date): Encaixe {
  const motivos: MotivoEncaixe[] = [];
  const texto = ` ${semAcento(`${e.titulo} ${e.resumo}`)} `;
  const modalidade = semAcento(e.tema ?? "");

  if (e.prazo && Date.parse(e.prazo) < agora.getTime()) motivos.push({ tipo: "impeditivo", texto: "Prazo para propostas já passou." });

  if (e.uf === perfil.uf) motivos.push({ tipo: "bom", texto: `Órgão do ${perfil.uf}, onde a GTM tem sede.` });
  else if (e.uf) motivos.push({ tipo: "atencao", texto: `Órgão de ${e.uf}: confirmar se o serviço pode ser feito a distância.` });

  if (/dispensa/.test(modalidade)) motivos.push({ tipo: "bom", texto: "Dispensa: disputa rápida, com menos documentos." });
  else if (/pregao/.test(modalidade)) motivos.push({ tipo: "bom", texto: "Pregão eletrônico: disputa por preço, feita on-line." });
  else if (/concorrencia/.test(modalidade)) motivos.push({ tipo: "atencao", texto: "Concorrência: costuma pedir mais documentos e qualificação técnica." });
  else if (/credenciamento/.test(modalidade)) motivos.push({ tipo: "atencao", texto: "Credenciamento: conferir as condições fixas de preço e serviço." });
  else if (/inexigibilidade/.test(modalidade)) motivos.push({ tipo: "impeditivo", texto: "Inexigibilidade: contratação direta de um fornecedor já escolhido." });

  if (/\bexclusiv[ao]s?\b[^.]{0,60}\b(me|epp|microempresas?|pequeno porte)\b/.test(texto)) motivos.push({ tipo: "bom", texto: "Exclusiva para ME e EPP." });
  if (e.valor !== null && e.valor !== undefined) {
    if (e.valor <= LIMITE_EXCLUSIVO_ME) motivos.push({ tipo: "bom", texto: "Até R$ 80 mil: faixa reservada a micro e pequenas empresas." });
    else if (e.valor > VALOR_ALTO) motivos.push({ tipo: "atencao", texto: "Valor alto: costuma exigir atestados de contratos parecidos e garantias." });
  }

  const revenda = /\b(aquisicao de (licencas?|equipamentos?|computadores|notebooks?|impressoras?)|licencas? de (uso|software)|locacao de (equipamentos?|impressoras?)|hardware|microcomputadores?|outsourcing de impressao|fornecimento de acesso|cessao (de )?(direitos? de )?uso|subscric(ao|oes)|assinaturas?|licenciamento)\b/.test(texto);
  const sobMedida = /\b(desenvolvimento (de|e manutencao de) (sistemas?|software|aplicativos?|sites?|portal|portais|solucoes?)|sob medida|customizad|chatbot|inteligencia artificial|automacao de (atendimento|processos?)|aplicativos? (movel|moveis|mobile|web)|site institucional|portal (web|institucional)|fabrica de software)/.test(texto);
  if (revenda) motivos.push({ tipo: "atencao", texto: "Compra ou assinatura de licença, plataforma pronta ou equipamento: a GTM teria que revender, não desenvolver." });
  if (sobMedida) motivos.push({ tipo: "bom", texto: "Serviço de desenvolvimento ou automação, o que a GTM faz." });
  else if (!revenda) motivos.push({ tipo: "atencao", texto: "Sistema pronto ou serviço de TI genérico: conferir o termo de referência." });

  motivos.push({ tipo: "atencao", texto: "Licitação pede certidões em dia (federal, estadual, municipal, FGTS e trabalhista)." });

  const nivel: NivelEncaixe = motivos.some((m) => m.tipo === "impeditivo") ? "nao" : motivos.some((m) => m.tipo === "atencao" && !/certidoes/.test(semAcento(m.texto))) ? "talvez" : "encaixa";
  const ordem = { impeditivo: 0, atencao: 1, bom: 2 };
  return { nivel, motivos: motivos.sort((a, b) => ordem[a.tipo] - ordem[b.tipo]) };
}

/* ---------------- Lista ---------------- */
/** Dias até o prazo (arredondado para cima); null sem prazo. */
export function diasAtePrazo(prazo: string | null, agora = new Date()): number | null {
  if (!prazo) return null;
  return Math.ceil((Date.parse(prazo) - agora.getTime()) / 86_400_000);
}

const PESO_NIVEL: Record<NivelEncaixe, number> = { encaixa: 0, talvez: 1, nao: 2 };

/** Ordem da lista: encaixe primeiro, depois prazo mais próximo (sem prazo no fim). */
export function ordenarEditais<T extends { encaixe: Encaixe; prazo: string | null }>(lista: T[]): T[] {
  return [...lista].sort(
    (a, b) =>
      PESO_NIVEL[a.encaixe.nivel] - PESO_NIVEL[b.encaixe.nivel] ||
      (a.prazo ? Date.parse(a.prazo) : Infinity) - (b.prazo ? Date.parse(b.prazo) : Infinity),
  );
}
