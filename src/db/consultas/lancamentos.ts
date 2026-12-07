// Lançamentos manuais do financeiro. Toda alteração grava no histórico, no mesmo lote.
import { and, asc, desc, eq, gte, isNotNull, lte } from "drizzle-orm";
import type { DadosLancamento, LancamentoManual, TipoLancamento } from "@/lib/regras/lancamentos";
import { db } from "../index";
import { historico, lancamentos } from "../schema";

type Linha = typeof lancamentos.$inferSelect;
const paraLancamento = (l: Linha): LancamentoManual => ({
  id: l.id,
  tipo: l.tipo as TipoLancamento,
  valor: l.valorCentavos / 100,
  data: l.data,
  descricao: l.descricao,
  categoria: l.categoria,
  contratoId: l.contratoId,
  cliente: l.cliente,
  mensalidade: l.mensalidade,
  comprovante: l.comprovante,
  observacoes: l.observacoes,
  criadoPor: l.criadoPor,
  criadoEm: l.criadoEm.toISOString(),
});

/** Lançamentos entre duas datas (inclusive), dos mais recentes para os mais antigos. */
export async function listarLancamentos(de: string, ate: string): Promise<LancamentoManual[]> {
  const linhas = await db
    .select()
    .from(lancamentos)
    .where(and(gte(lancamentos.data, de), lte(lancamentos.data, ate)))
    .orderBy(desc(lancamentos.data), desc(lancamentos.criadoEm));
  return linhas.map(paraLancamento);
}

/** Baixas de mensalidade (de qualquer data): definem quais cobranças estão pagas. */
export async function listarPagamentosMensalidade(): Promise<LancamentoManual[]> {
  const linhas = await db.select().from(lancamentos).where(isNotNull(lancamentos.mensalidade)).orderBy(asc(lancamentos.data));
  return linhas.map(paraLancamento);
}

export async function buscarLancamento(id: string): Promise<LancamentoManual | null> {
  const [l] = await db.select().from(lancamentos).where(eq(lancamentos.id, id));
  return l ? paraLancamento(l) : null;
}

const campos = (d: DadosLancamento) => ({
  tipo: d.tipo,
  valorCentavos: Math.round(d.valor * 100),
  data: d.data,
  descricao: d.descricao,
  categoria: d.categoria,
  contratoId: d.contratoId,
  cliente: d.cliente,
  mensalidade: d.mensalidade,
  comprovante: d.comprovante,
  observacoes: d.observacoes,
});
const resumo = (d: DadosLancamento) => ({ tipo: d.tipo, valor: d.valor, data: d.data, descricao: d.descricao, mensalidade: d.mensalidade });

/** Cria (sem id) ou atualiza. Devolve o id, ou null se o id não existe. */
export async function salvarLancamento(d: DadosLancamento, socioId: string): Promise<string | null> {
  if (d.id) {
    const [atual] = await db.select({ id: lancamentos.id }).from(lancamentos).where(eq(lancamentos.id, d.id));
    if (!atual) return null;
    await db.batch([
      db.update(lancamentos).set({ ...campos(d), atualizadoEm: new Date() }).where(eq(lancamentos.id, d.id)),
      db.insert(historico).values({ atorTipo: "socio", atorId: socioId, acao: "editou", entidade: "lancamento", entidadeId: d.id, detalhes: resumo(d) }),
    ]);
    return d.id;
  }
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(lancamentos).values({ id, ...campos(d), criadoPor: socioId }),
    db.insert(historico).values({ atorTipo: "socio", atorId: socioId, acao: "criou", entidade: "lancamento", entidadeId: id, detalhes: resumo(d) }),
  ]);
  return id;
}

export async function excluirLancamento(id: string, socioId: string): Promise<boolean> {
  const [atual] = await db.select().from(lancamentos).where(eq(lancamentos.id, id));
  if (!atual) return false;
  await db.batch([
    db.delete(lancamentos).where(eq(lancamentos.id, id)),
    db.insert(historico).values({
      atorTipo: "socio",
      atorId: socioId,
      acao: "excluiu",
      entidade: "lancamento",
      entidadeId: id,
      detalhes: { tipo: atual.tipo, valor: atual.valorCentavos / 100, data: atual.data, descricao: atual.descricao, mensalidade: atual.mensalidade },
    }),
  ]);
  return true;
}
