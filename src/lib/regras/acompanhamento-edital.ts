// Acompanhamento depois da inscrição: caminho das situações, resultado (valores, nota, motivo, datas)
// e o resumo de resultados da GTM (quantos tentou, quantos ganhou, quanto entrou).
// Tudo puro, com testes em acompanhamento-edital.test.ts.
import { z } from "zod";
import type { EditalRadar, EtapaEdital, ResultadoEdital, SituacaoEdital, TipoEdital } from "./radar-editais";

/* ---------------- Caminho das situações ---------------- */
/** Antes de enviar: decisão dos sócios. Depois: o que o órgão respondeu. */
export const ANTES_DO_ENVIO: SituacaoEdital[] = ["nova", "acompanhando", "inscrever"];
export const DEPOIS_DO_ENVIO: SituacaoEdital[] = ["enviado", "avaliacao", "aprovado", "reprovado", "contratado"];
export const RESULTADO_FINAL: SituacaoEdital[] = ["reprovado", "contratado"];

/** Para onde dá para ir a partir de cada situação (os botões da ficha). */
export const PROXIMAS: Record<SituacaoEdital, SituacaoEdital[]> = {
  nova: ["inscrever", "acompanhando", "enviado", "descartado"],
  acompanhando: ["inscrever", "enviado", "descartado"],
  inscrever: ["enviado", "acompanhando", "descartado"],
  enviado: ["avaliacao", "aprovado", "reprovado"],
  avaliacao: ["aprovado", "reprovado"],
  aprovado: ["contratado", "reprovado"],
  reprovado: [],
  contratado: [],
  descartado: [],
};

/** "Voltar uma etapa": desfaz o último passo sem perder o caminho. */
export const ANTERIOR: Record<SituacaoEdital, SituacaoEdital | null> = {
  nova: null,
  acompanhando: "nova",
  inscrever: "nova",
  descartado: "nova",
  enviado: "inscrever",
  avaliacao: "enviado",
  aprovado: "avaliacao",
  reprovado: "avaliacao",
  contratado: "aprovado",
};

export const podeMudar = (de: SituacaoEdital, para: SituacaoEdital) => PROXIMAS[de].includes(para) || ANTERIOR[de] === para;

/** Acrescenta a etapa ao caminho (guarda no máximo as 30 últimas). */
export function registrarEtapa(etapas: EtapaEdital[] | undefined, situacao: SituacaoEdital, por: string | null, em = new Date()): EtapaEdital[] {
  return [...(etapas ?? []), { situacao, em: em.toISOString(), por }].slice(-30);
}

/* ---------------- Resultado ---------------- */
export const RESULTADO_VAZIO: ResultadoEdital = {
  valorPedido: null,
  valorAprovado: null,
  nota: "",
  motivo: "",
  observacoes: "",
  dataResultado: null,
  prazoRecurso: null,
  dataAssinatura: null,
  contratoId: null,
};

const reaisOpcional = z
  .union([z.number(), z.string()])
  .transform((v, ctx) => {
    if (typeof v === "number") return v;
    const t = v.trim();
    if (!t) return null;
    // Aceita "12.500,00", "12500,5" e "12500.50".
    const n = Number(/,\d{1,2}$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, ""));
    if (!Number.isFinite(n)) {
      ctx.addIssue({ code: "custom", message: "Valor inválido." });
      return z.NEVER;
    }
    return n;
  })
  .refine((v) => v === null || (v >= 0 && v <= 1e11), "Valor inválido.");
const dataOpcional = z
  .string()
  .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Data inválida.")
  .transform((v) => v || null);

export const esquemaResultado = z.object({
  id: z.string().uuid().or(z.string().regex(/^demo-[\w-]+$/)),
  valorPedido: reaisOpcional,
  valorAprovado: reaisOpcional,
  nota: z.string().trim().max(60, "Use no máximo 60 caracteres."),
  motivo: z.string().trim().max(1000, "Use no máximo 1000 caracteres."),
  observacoes: z.string().trim().max(1000, "Use no máximo 1000 caracteres."),
  dataResultado: dataOpcional,
  prazoRecurso: dataOpcional,
  dataAssinatura: dataOpcional,
});
export type DadosResultado = z.infer<typeof esquemaResultado>;

/** Datas do acompanhamento que podem ir para a Agenda. */
export function datasDoResultado(r: ResultadoEdital | null | undefined): { data: string; etapa: string }[] {
  if (!r) return [];
  return [
    r.dataResultado && { data: r.dataResultado, etapa: "Resultado" },
    r.prazoRecurso && { data: r.prazoRecurso, etapa: "Prazo de recurso" },
    r.dataAssinatura && { data: r.dataAssinatura, etapa: "Assinatura do contrato" },
  ].filter((x): x is { data: string; etapa: string } => !!x);
}

/* ---------------- Resumo de resultados ---------------- */
export type GrupoResultado = "fomento" | "licitacao";
export const grupoDoTipo = (t: TipoEdital): GrupoResultado => (t === "licitacao" ? "licitacao" : "fomento");

export type ResumoGrupo = {
  /** Inscrições enviadas (qualquer situação depois do envio). */
  enviados: number;
  /** Ainda sem resposta final (enviado, em avaliação, aprovado sem contrato). */
  emAndamento: number;
  ganhos: number;
  perdidos: number;
  /** Ganhos sobre os que já têm resposta (ganhos + perdidos); null sem nenhuma resposta. */
  taxa: number | null;
  /** Soma do valor aprovado dos ganhos. */
  valorGanho: number;
};

const ganho = (s: SituacaoEdital) => s === "aprovado" || s === "contratado";

function resumir(lista: Pick<EditalRadar, "situacao" | "resultado">[]): ResumoGrupo {
  const enviados = lista.filter((e) => DEPOIS_DO_ENVIO.includes(e.situacao));
  const ganhos = enviados.filter((e) => ganho(e.situacao));
  const perdidos = enviados.filter((e) => e.situacao === "reprovado").length;
  const respondidos = ganhos.length + perdidos;
  return {
    enviados: enviados.length,
    emAndamento: enviados.filter((e) => e.situacao === "enviado" || e.situacao === "avaliacao" || e.situacao === "aprovado").length,
    ganhos: ganhos.length,
    perdidos,
    taxa: respondidos ? ganhos.length / respondidos : null,
    valorGanho: ganhos.reduce((a, e) => a + (e.resultado?.valorAprovado ?? 0), 0),
  };
}

export function resumoResultados(editais: Pick<EditalRadar, "situacao" | "resultado" | "tipo">[]): Record<GrupoResultado | "total", ResumoGrupo> {
  return {
    total: resumir(editais),
    fomento: resumir(editais.filter((e) => grupoDoTipo(e.tipo) === "fomento")),
    licitacao: resumir(editais.filter((e) => grupoDoTipo(e.tipo) === "licitacao")),
  };
}

/** Motivos de "não aprovado" registrados, os mais recentes primeiro (aprendizado para as próximas). */
export function motivosDeReprovacao(editais: Pick<EditalRadar, "id" | "titulo" | "situacao" | "situacaoEm" | "resultado">[], limite = 5) {
  return editais
    .filter((e) => e.situacao === "reprovado" && e.resultado?.motivo.trim())
    .sort((a, b) => (b.situacaoEm ?? "").localeCompare(a.situacaoEm ?? ""))
    .slice(0, limite)
    .map((e) => ({ id: e.id, titulo: e.titulo, motivo: e.resultado!.motivo, nota: e.resultado!.nota }));
}
