// Análise completa de um edital (etapa 3 da busca de editais): formato da resposta da IA, checagens do PDF,
// requisitos marcados contra o perfil (sem página e trecho, vira "Verificar") e datas que podem ir para a Agenda.
// Tudo puro, com testes em analise-edital.test.ts.
import { z } from "zod";
import { normalizarMarcacao, vereditoEdital, type Requisito, type VereditoEdital } from "./editais";
import { datasDoResultado } from "./acompanhamento-edital";
import type { EditalRadar } from "./radar-editais";

/* ---------------- Formato da resposta (saída estruturada) ---------------- */
// Sem min/max: a saída estruturada da API aceita só um subconjunto de JSON Schema.
const pagina = z.number().nullable().describe("Página do PDF onde está a informação; null se não achou.");

export const esquemaAnaliseEdital = z.object({
  resumo: z.string().describe("O que é o edital, em 2 parágrafos curtos e diretos."),
  objetivo: z.string(),
  publicoElegivel: z.string().describe("Quem pode participar, com porte, tempo de CNPJ, região e exigências de equipe."),
  valores: z.object({
    porProjeto: z.string().describe("Valor por proposta e faixas, como está no edital."),
    total: z.string().describe("Orçamento total da chamada."),
    contrapartida: z.string().describe("Contrapartida exigida (financeira ou econômica) ou 'Não exige'."),
    usoDoRecurso: z.string().describe("O que o recurso pode e não pode pagar."),
  }),
  cronograma: z.array(
    z.object({
      etapa: z.string(),
      data: z.string().describe("Data ou período como está no edital."),
      dataIso: z.string().nullable().describe("Data final da etapa no formato AAAA-MM-DD; null se não houver data exata."),
      pagina,
    }),
  ),
  fases: z.array(z.object({ nome: z.string(), descricao: z.string(), eliminatoria: z.boolean() })),
  criterios: z.array(z.object({ criterio: z.string(), peso: z.string().describe("Peso ou pontuação máxima, como está no edital."), pagina })),
  documentos: z.array(z.object({ documento: z.string(), quando: z.string().describe("Na inscrição, na contratação etc."), pagina })),
  requisitos: z.array(
    z.object({
      texto: z.string().describe("O requisito, curto."),
      eliminatorio: z.boolean(),
      marcacao: z.enum(["atende", "nao_atende", "verificar"]).describe("Se a GTM atende, pelo perfil enviado."),
      pagina,
      trecho: z.string().describe("Trecho literal do edital que sustenta o requisito; vazio se não achou."),
      perfil: z.string().describe("O dado do perfil da GTM usado na marcação."),
    }),
  ),
  pontosAtencao: z.array(z.string()),
  recomendacao: z.object({ decisao: z.enum(["inscrever", "avaliar", "nao_inscrever"]), texto: z.string() }),
});
export type AnaliseEdital = z.infer<typeof esquemaAnaliseEdital>;

export const NOME_DECISAO: Record<AnaliseEdital["recomendacao"]["decisao"], string> = {
  inscrever: "Vale se inscrever",
  avaliar: "Avaliar com cuidado",
  nao_inscrever: "Não vale agora",
};

/** Análise guardada com o edital. */
export type AnaliseSalva = {
  conteudo: AnaliseEdital;
  modelo: string;
  /** true quando foi montada sem IA (demonstração ou chave não configurada). */
  exemplo: boolean;
  custoBRL: number;
  autor: string;
  criadoEm: string;
  /** De onde veio o PDF lido. */
  pdfUrl: string | null;
};

export const esquemaPedidoAnalise = z.object({
  id: z.string().uuid().or(z.string().regex(/^demo-[\w-]+$/)),
  /** Link do PDF quando a lista oficial não trouxe um. */
  pdfUrl: z.string().trim().max(1000).optional().or(z.literal("")),
});

/** Eventos que a rota de análise manda ao navegador, um JSON por linha. */
export type EventoAnalise =
  | { tipo: "progresso"; fase: "baixando" | "pensando" | "escrevendo"; caracteres: number }
  | { tipo: "fim" }
  | { tipo: "erro"; mensagem: string };

/* ---------------- PDF ---------------- */
/** Tamanho máximo do PDF aceito (a API recebe até 32 MB por pedido, em base64). */
export const PDF_MAX_BYTES = 20 * 1024 * 1024;
/** Páginas máximas lidas (limite da leitura de PDF da API). */
export const PDF_MAX_PAGINAS = 100;

/** Só https, com nome de domínio (nada de IP ou localhost). */
export function urlPdfValida(url: string): boolean {
  if (!URL.canParse(url)) return false;
  const u = new URL(url);
  if (u.protocol !== "https:" || u.username || u.password) return false;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^\d+(\.\d+){3}$/.test(h) || h.includes(":") || !h.includes(".")) return false;
  return true;
}

/** O arquivo começa com "%PDF-" (os primeiros bytes, para não confiar no tipo informado pelo servidor). */
export const ehPdf = (bytes: Uint8Array) => bytes.length > 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";

/** Conta as páginas pelo texto cru do PDF ("/Type /Page"). É uma estimativa: serve para barrar PDFs enormes. */
export function contarPaginasPdf(bytes: Uint8Array): number {
  const texto = new TextDecoder("latin1").decode(bytes);
  return (texto.match(/\/Type\s*\/Page(?!s)\b/g) ?? []).length;
}

/* ---------------- Requisitos e veredito ---------------- */
/** Requisitos com a marcação normalizada: sem página e trecho citados, fica "Verificar". */
export function requisitosDaAnalise(a: AnaliseEdital): Requisito[] {
  return a.requisitos.map((r, i) => {
    const req: Requisito = { id: String(i + 1), texto: r.texto, eliminatorio: r.eliminatorio, marcacao: r.marcacao, pagina: r.pagina, trecho: r.trecho, perfil: r.perfil };
    return { ...req, marcacao: normalizarMarcacao(req) };
  });
}

export function vereditoDaAnalise(a: AnaliseEdital): VereditoEdital {
  return vereditoEdital(requisitosDaAnalise(a));
}

/* ---------------- Agenda ---------------- */
export type DataAgenda = { data: string; titulo: string; origem: "prazo" | "cronograma" | "acompanhamento" };

/** Data (AAAA-MM-DD) em Brasília de um instante ISO. */
const dataBrasilia = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/**
 * Datas do edital que podem ir para a Agenda: o prazo do radar, as etapas do cronograma da análise
 * com data exata e as datas do acompanhamento (resultado, recurso, assinatura). Só datas de hoje em diante, sem repetir a mesma etapa no mesmo dia.
 */
export function datasParaAgenda(e: Pick<EditalRadar, "prazo" | "titulo"> & Partial<Pick<EditalRadar, "resultado">>, analise: AnaliseEdital | null, agora = new Date()): DataAgenda[] {
  const hoje = dataBrasilia(agora.toISOString());
  const nome = e.titulo.length > 70 ? `${e.titulo.slice(0, 67)}…` : e.titulo;
  const saida: DataAgenda[] = [];
  if (e.prazo) saida.push({ data: dataBrasilia(e.prazo), titulo: `Prazo de inscrição — ${nome}`, origem: "prazo" });
  for (const c of analise?.cronograma ?? []) {
    if (!c.dataIso || !/^\d{4}-\d{2}-\d{2}$/.test(c.dataIso) || Number.isNaN(Date.parse(c.dataIso))) continue;
    const etapa = c.etapa.trim().slice(0, 60);
    saida.push({ data: c.dataIso, titulo: `${etapa} — ${nome}`, origem: "cronograma" });
  }
  // Depois da inscrição: resultado, recurso e assinatura registrados pelos sócios.
  for (const d of datasDoResultado(e.resultado)) saida.push({ data: d.data, titulo: `${d.etapa} — ${nome}`, origem: "acompanhamento" });
  const prazo = saida.find((d) => d.origem === "prazo")?.data;
  const vistos = new Set<string>();
  return saida
    .filter((d) => d.data >= hoje)
    // A etapa de inscrições do cronograma no mesmo dia do prazo do radar é a mesma data.
    .filter((d) => !(d.origem === "cronograma" && d.data === prazo && /inscri/i.test(d.titulo)))
    .filter((d) => !vistos.has(chaveData(d)) && !!vistos.add(chaveData(d)))
    .sort((a, b) => a.data.localeCompare(b.data))
    .slice(0, 12);
}

/** Identifica uma data na escolha do sócio (o servidor refaz a lista e só aceita as que existem). */
export const chaveData = (d: DataAgenda) => `${d.data}|${d.titulo}`;

export const esquemaPedidoAgenda = z.object({
  id: z.string().uuid().or(z.string().regex(/^demo-[\w-]+$/)),
  socioId: z.string().min(1, "Escolha o responsável."),
  datas: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}\|/)).min(1, "Escolha ao menos uma data.").max(12),
});
