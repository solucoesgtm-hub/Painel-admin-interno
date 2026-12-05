// Documentos da GTM para editais e licitações: certidões com validade, documentos da empresa e atestados.
// O arquivo fica onde os sócios já guardam (Google Drive etc.): o Hub guarda o link, a validade e avisa antes de vencer.
// Também cruza os documentos que a análise de um edital pede com o que a GTM já tem.
// Tudo puro, com testes em documentos.test.ts.
import { z } from "zod";

export const TIPOS_DOCUMENTO = [
  "cnd_federal",
  "cnd_estadual",
  "cnd_municipal",
  "crf_fgts",
  "cndt",
  "falencia",
  "ccmei",
  "cartao_cnpj",
  "atestado",
  "curriculo",
  "outro",
] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];

type InfoTipo = {
  nome: string;
  /** Certidão: tem validade e entra nos avisos. */
  certidao: boolean;
  /** Validade típica, para ajudar quem cadastra. */
  validadeTipica?: string;
  /** Onde emitir (página oficial). */
  emitir?: string;
  /** Como o documento costuma aparecer escrito no edital (sem acento, minúsculas). */
  termos: RegExp;
};

export const INFO_DOCUMENTO: Record<TipoDocumento, InfoTipo> = {
  cnd_federal: {
    nome: "Certidão federal (Receita e PGFN)",
    certidao: true,
    validadeTipica: "180 dias",
    emitir: "https://servicos.receitafederal.gov.br/servico/certidoes/",
    termos: /\b(federa(l|is)|uniao|receita federal|divida ativa da uniao|pgfn|tributos federais)\b/,
  },
  cnd_estadual: {
    nome: "Certidão estadual (SEFAZ-ES)",
    certidao: true,
    validadeTipica: "conferir na certidão",
    emitir: "https://sefaz.es.gov.br/orientacoes-de-certidoes",
    termos: /\b(estadua(l|is)|fazenda estadual|sefaz)\b/,
  },
  cnd_municipal: {
    nome: "Certidão municipal",
    certidao: true,
    validadeTipica: "conferir na certidão",
    termos: /\b(municipa(l|is)|fazenda municipal|prefeitura)\b/,
  },
  crf_fgts: {
    nome: "Certificado de regularidade do FGTS",
    certidao: true,
    validadeTipica: "30 dias",
    emitir: "https://consulta-crf.caixa.gov.br/consultacrf/pages/consultaEmpregador.jsf",
    termos: /\b(fgts|crf|fundo de garantia)\b/,
  },
  cndt: {
    nome: "Certidão trabalhista (CNDT)",
    certidao: true,
    validadeTipica: "180 dias",
    emitir: "https://cndt-certidao.tst.jus.br/inicio.faces",
    termos: /\b(cndt|trabalhista|debitos trabalhistas|justica do trabalho)\b/,
  },
  falencia: {
    nome: "Certidão de falência e recuperação judicial",
    certidao: true,
    validadeTipica: "conferir na certidão",
    termos: /\b(falencia|recuperacao judicial|concordata)\b/,
  },
  ccmei: {
    nome: "CCMEI ou ato constitutivo",
    certidao: false,
    termos: /\b(ccmei|certificado da condicao de microempreendedor|ato constitutivo|contrato social|estatuto social|requerimento de empresario)\b/,
  },
  cartao_cnpj: {
    nome: "Cartão CNPJ",
    certidao: false,
    termos: /\b(cartao (do )?cnpj|comprovante de inscricao (e de situacao cadastral )?no cnpj|inscricao no cnpj)\b/,
  },
  atestado: {
    nome: "Atestado de capacidade técnica",
    certidao: false,
    termos: /\b(atestados? de capacidade|capacidade tecnica|atestados? tecnicos?)\b/,
  },
  curriculo: {
    nome: "Currículo da equipe",
    certidao: false,
    termos: /\b(curriculos?|lattes|qualificacao da equipe)\b/,
  },
  outro: { nome: "Outro documento", certidao: false, termos: /$^/ },
};

export type DocumentoEmpresa = {
  id: string;
  tipo: TipoDocumento;
  /** Nome livre: "Atestado — Clínica Exemplo", "Certidão municipal de Marilândia". */
  nome: string;
  /** AAAA-MM-DD; obrigatória nas certidões. */
  validade: string | null;
  emitidoEm: string | null;
  /** Link do arquivo (Drive, site do órgão). */
  link: string;
  observacoes: string;
  atualizadoEm: string;
};

/* ---------------- Situação ---------------- */
/** Dias antes do vencimento em que a certidão passa a pedir renovação (e o celular avisa). */
export const AVISO_DIAS = [15, 3] as const;

export type SituacaoDocumento =
  | { tipo: "valido"; dias: number | null }
  | { tipo: "vence"; dias: number }
  | { tipo: "vencido"; dias: number };

const diaUtc = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);

/** Dias de `hoje` até `validade` (datas AAAA-MM-DD). Vence no fim do dia da validade. */
export const diasAteVencer = (validade: string, hoje: string) => Math.round((diaUtc(validade) - diaUtc(hoje)) / 86_400_000);

export function situacaoDocumento(d: Pick<DocumentoEmpresa, "validade">, hoje: string): SituacaoDocumento {
  if (!d.validade) return { tipo: "valido", dias: null };
  const dias = diasAteVencer(d.validade, hoje);
  if (dias < 0) return { tipo: "vencido", dias: -dias };
  if (dias <= AVISO_DIAS[0]) return { tipo: "vence", dias };
  return { tipo: "valido", dias };
}

/** Certidões que pedem atenção (vencidas ou a até 15 dias), das mais urgentes para as menos. */
export function certidoesPedindoAtencao(docs: DocumentoEmpresa[], hoje: string) {
  return docs
    .filter((d) => INFO_DOCUMENTO[d.tipo].certidao && d.validade)
    .map((d) => ({ d, s: situacaoDocumento(d, hoje) }))
    .filter(({ s }) => s.tipo !== "valido")
    .sort((a, b) => a.d.validade!.localeCompare(b.d.validade!));
}

/** Avisos do dia (rotina das 6h): certidão a 15 ou 3 dias de vencer, ou que venceu ontem. */
export function avisosDeVencimento(docs: DocumentoEmpresa[], hoje: string): { titulo: string; texto: string; url: string }[] {
  const saida: { titulo: string; texto: string; url: string }[] = [];
  for (const d of docs) {
    if (!INFO_DOCUMENTO[d.tipo].certidao || !d.validade) continue;
    const dias = diasAteVencer(d.validade, hoje);
    const validade = d.validade.split("-").reverse().join("/");
    if ((AVISO_DIAS as readonly number[]).includes(dias)) {
      saida.push({ titulo: `${d.nome} vence em ${dias} dias`, texto: `Válida até ${validade}. Emita a nova antes de enviar propostas ou inscrições.`, url: "/empresa/documentos" });
    } else if (dias === -1) {
      saida.push({ titulo: `${d.nome} venceu`, texto: `Venceu em ${validade}. Sem ela, a GTM não passa na habilitação de licitações.`, url: "/empresa/documentos" });
    }
  }
  return saida;
}

/* ---------------- Documentos do edital x o que a GTM tem ---------------- */
const semAcento = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Tipos de documento citados num item da lista de documentos do edital (pode citar mais de um). */
export function tiposCitados(texto: string): TipoDocumento[] {
  const t = ` ${semAcento(texto)} `;
  return TIPOS_DOCUMENTO.filter((tipo) => INFO_DOCUMENTO[tipo].termos.test(t));
}

export type CruzamentoDocumento =
  | { tipo: "tem"; documento: DocumentoEmpresa }
  | { tipo: "vencido"; documento: DocumentoEmpresa }
  | { tipo: "falta"; nome: string }
  | { tipo: "desconhecido" };

/**
 * Para um documento pedido no edital: a GTM tem (válido), tem vencido, ou falta.
 * Se o item citar vários tipos (ex.: "certidões federal, estadual e municipal"), a pior situação vale.
 * "desconhecido" quando o texto não bate com nenhum tipo cadastrável (ex.: plano de trabalho).
 */
export function cruzarDocumento(pedido: string, docs: DocumentoEmpresa[], hoje: string): CruzamentoDocumento[] {
  const tipos = tiposCitados(pedido);
  if (tipos.length === 0) return [{ tipo: "desconhecido" }];
  return tipos.map((tipo) => {
    const candidatos = docs.filter((d) => d.tipo === tipo).sort((a, b) => (b.validade ?? "9999").localeCompare(a.validade ?? "9999"));
    const melhor = candidatos[0];
    if (!melhor) return { tipo: "falta", nome: INFO_DOCUMENTO[tipo].nome };
    return situacaoDocumento(melhor, hoje).tipo === "vencido" ? { tipo: "vencido", documento: melhor } : { tipo: "tem", documento: melhor };
  });
}

/* ---------------- Formulário ---------------- */
const dataOpcional = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.").or(z.literal(""));

export const esquemaDocumento = z
  .object({
    id: z.string().max(64).optional(),
    tipo: z.enum(TIPOS_DOCUMENTO, { message: "Escolha o tipo." }),
    nome: z.string().trim().min(2, "Informe o nome.").max(120, "Use no máximo 120 caracteres."),
    validade: dataOpcional,
    emitidoEm: dataOpcional,
    link: z
      .string()
      .trim()
      .max(1000)
      .refine((v) => v === "" || (URL.canParse(v) && /^https:\/\//i.test(v)), "Use um link https:// (por exemplo, do Google Drive)."),
    observacoes: z.string().trim().max(500, "Use no máximo 500 caracteres."),
  })
  .refine((d) => !INFO_DOCUMENTO[d.tipo].certidao || d.validade !== "", { message: "Certidão precisa da data de validade.", path: ["validade"] })
  .refine((d) => !d.validade || !d.emitidoEm || d.validade >= d.emitidoEm, { message: "A validade precisa ser depois da emissão.", path: ["validade"] });
export type DadosDocumento = z.infer<typeof esquemaDocumento>;
