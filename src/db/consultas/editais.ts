// Editais do radar. Cada execução grava os editais da fonte, fecha os que sumiram da lista oficial
// e registra o resultado, tudo no mesmo lote. Mudanças de situação gravam no histórico.
import { and, desc, eq, getTableColumns, inArray, notInArray, sql } from "drizzle-orm";
import type { AnaliseSalva } from "@/lib/regras/analise-edital";
import { registrarEtapa } from "@/lib/regras/acompanhamento-edital";
import type { EditalEncontrado, EditalRadar, ExecucaoRadar, FonteEdital, ResultadoEdital, SituacaoEdital } from "@/lib/regras/radar-editais";
import { db } from "../index";
import { editais, historico, radarExecucoes } from "../schema";

type Linha = Omit<typeof editais.$inferSelect, "analise"> & { analise?: AnaliseSalva | null };

function paraEdital(l: Linha): EditalRadar {
  return {
    id: l.id,
    fonte: l.fonte as FonteEdital,
    chaveFonte: l.chaveFonte,
    orgao: l.orgao,
    titulo: l.titulo,
    resumo: l.resumo,
    link: l.link,
    pdfUrl: l.pdfUrl,
    tipo: l.tipo as EditalRadar["tipo"],
    publico: (l.publico ?? []) as EditalRadar["publico"],
    uf: l.uf,
    tema: l.tema,
    prazo: l.prazo ? l.prazo.toISOString() : null,
    valor: l.valor,
    valorRotulo: l.valorRotulo,
    aberto: l.aberto,
    situacao: l.situacao as SituacaoEdital,
    situacaoPor: l.situacaoPor,
    situacaoEm: l.situacaoEm ? l.situacaoEm.toISOString() : null,
    vistoEm: l.vistoEm.toISOString(),
    criadoEm: l.criadoEm.toISOString(),
    analiseEm: l.analiseEm ? l.analiseEm.toISOString() : null,
    ...(l.analise !== undefined ? { analise: l.analise } : {}),
    agendaEm: l.agendaEm ? l.agendaEm.toISOString() : null,
    etapas: l.etapas ?? [],
    resultado: l.resultado ?? null,
  };
}

/** A lista não carrega o conteúdo das análises (pode ser grande). */
const { analise: _semAnalise, ...colunasLista } = getTableColumns(editais);

export async function listarEditais(): Promise<EditalRadar[]> {
  const linhas = await db.select(colunasLista).from(editais).orderBy(desc(editais.criadoEm)).limit(500);
  return linhas.map(paraEdital);
}

export async function buscarEdital(id: string): Promise<EditalRadar | null> {
  const [l] = await db.select().from(editais).where(eq(editais.id, id));
  return l ? paraEdital(l) : null;
}

/** Grava o que a fonte devolveu: insere os novos, atualiza os já conhecidos e fecha os que sumiram. */
export async function salvarDoRadar(fonte: FonteEdital, lista: EditalEncontrado[]) {
  const chaves = lista.map((e) => e.chaveFonte);
  const existentes = chaves.length
    ? await db.select({ chave: editais.chaveFonte }).from(editais).where(and(eq(editais.fonte, fonte), inArray(editais.chaveFonte, chaves)))
    : [];
  const conhecidas = new Set(existentes.map((e) => e.chave));
  const novasChaves = chaves.filter((c) => !conhecidas.has(c));
  const novos = novasChaves.length;
  const agora = new Date();

  const valores = lista.map((e) => ({
    fonte,
    chaveFonte: e.chaveFonte,
    orgao: e.orgao,
    titulo: e.titulo,
    resumo: e.resumo,
    link: e.link,
    pdfUrl: e.pdfUrl,
    tipo: e.tipo,
    publico: e.publico,
    uf: e.uf,
    tema: e.tema,
    prazo: e.prazo ? new Date(e.prazo) : null,
    valor: e.valor,
    valorRotulo: e.valorRotulo,
    aberto: true,
    vistoEm: agora,
  }));
  const excluido = (coluna: string) => sql.raw(`excluded.${coluna}`);
  const fechar = db
    .update(editais)
    .set({ aberto: false })
    .where(chaves.length ? and(eq(editais.fonte, fonte), eq(editais.aberto, true), notInArray(editais.chaveFonte, chaves)) : and(eq(editais.fonte, fonte), eq(editais.aberto, true)));
  const registro = db.insert(radarExecucoes).values({ fonte, ok: true, encontrados: lista.length, novos });

  if (valores.length) {
    await db.batch([
      db
        .insert(editais)
        .values(valores)
        .onConflictDoUpdate({
          target: [editais.fonte, editais.chaveFonte],
          set: {
            orgao: excluido("orgao"),
            titulo: excluido("titulo"),
            resumo: excluido("resumo"),
            link: excluido("link"),
            pdfUrl: excluido("pdf_url"),
            tipo: excluido("tipo"),
            publico: excluido("publico"),
            uf: excluido("uf"),
            tema: excluido("tema"),
            prazo: excluido("prazo"),
            valor: excluido("valor"),
            valorRotulo: excluido("valor_rotulo"),
            aberto: true,
            vistoEm: excluido("visto_em"),
          },
        }),
      fechar,
      registro,
    ]);
  } else {
    await db.batch([fechar, registro]);
  }
  return { encontrados: lista.length, novos, novasChaves };
}

export async function registrarFalha(fonte: FonteEdital, erro: string) {
  await db.insert(radarExecucoes).values({ fonte, ok: false, erro: erro.slice(0, 500) });
}

/** As três últimas execuções de cada fonte (para o aviso de falhas seguidas). */
export async function execucoesRecentes(): Promise<ExecucaoRadar[]> {
  const r = await db.execute<{ fonte: FonteEdital; ok: boolean; encontrados: number; novos: number; erro: string | null; criado_em: string }>(sql`
    SELECT fonte, ok, encontrados, novos, erro, criado_em::text AS criado_em FROM (
      SELECT *, row_number() OVER (PARTITION BY fonte ORDER BY criado_em DESC) AS n FROM radar_execucoes
    ) x WHERE n <= 3`);
  return r.rows.map((l) => ({ fonte: l.fonte, ok: l.ok, encontrados: l.encontrados, novos: l.novos, erro: l.erro, criadoEm: new Date(l.criado_em).toISOString() }));
}

/** A última execução de cada fonte. */
export async function ultimasExecucoes(): Promise<ExecucaoRadar[]> {
  const r = await db.execute<{ fonte: FonteEdital; ok: boolean; encontrados: number; novos: number; erro: string | null; criado_em: string }>(sql`
    SELECT DISTINCT ON (fonte) fonte, ok, encontrados, novos, erro, criado_em::text AS criado_em
      FROM radar_execucoes ORDER BY fonte, criado_em DESC`);
  return r.rows.map((l) => ({ fonte: l.fonte, ok: l.ok, encontrados: l.encontrados, novos: l.novos, erro: l.erro, criadoEm: new Date(l.criado_em).toISOString() }));
}

export async function mudarSituacao(id: string, situacao: SituacaoEdital, socioId: string) {
  const [e] = await db.select({ titulo: editais.titulo, situacao: editais.situacao, etapas: editais.etapas }).from(editais).where(eq(editais.id, id));
  if (!e) return false;
  const etapas = registrarEtapa(e.etapas, situacao, socioId);
  await db.batch([
    db.update(editais).set({ situacao, situacaoPor: socioId, situacaoEm: new Date(), etapas }).where(eq(editais.id, id)),
    db.insert(historico).values({ atorTipo: "socio", atorId: socioId, acao: "editou", entidade: "edital", entidadeId: id, detalhes: { nome: e.titulo, de: e.situacao, para: situacao } }),
  ]);
  return true;
}

/** Grava o resultado (valores, nota, motivo, datas, contrato) e o histórico no mesmo lote. */
export async function salvarResultado(id: string, resultado: ResultadoEdital, socioId: string, nome: string) {
  const [e] = await db.select({ titulo: editais.titulo }).from(editais).where(eq(editais.id, id));
  if (!e) return false;
  await db.batch([
    db.update(editais).set({ resultado }).where(eq(editais.id, id)),
    db.insert(historico).values({ atorTipo: "socio", atorId: socioId, acao: "editou", entidade: "edital", entidadeId: id, detalhes: { nome: `${nome} — ${e.titulo}` } }),
  ]);
  return true;
}

/** Grava a análise completa do edital e o histórico no mesmo lote. */
export async function salvarAnalise(id: string, analise: AnaliseSalva, socioId: string) {
  const [e] = await db.select({ titulo: editais.titulo }).from(editais).where(eq(editais.id, id));
  if (!e) return false;
  await db.batch([
    db.update(editais).set({ analise, analiseEm: new Date(analise.criadoEm) }).where(eq(editais.id, id)),
    db.insert(historico).values({
      atorTipo: "socio", atorId: socioId, acao: "executou", entidade: "edital", entidadeId: id,
      detalhes: { nome: `Análise — ${e.titulo}`, modelo: analise.modelo, exemplo: analise.exemplo },
    }),
  ]);
  return true;
}

/** Marca que os prazos foram para a Agenda. */
export async function marcarAgenda(id: string, socioId: string, quantas: number) {
  const [e] = await db.select({ titulo: editais.titulo }).from(editais).where(eq(editais.id, id));
  if (!e) return false;
  await db.batch([
    db.update(editais).set({ agendaEm: new Date() }).where(eq(editais.id, id)),
    db.insert(historico).values({ atorTipo: "socio", atorId: socioId, acao: "criou", entidade: "edital", entidadeId: id, detalhes: { nome: `Prazos na Agenda (${quantas}) — ${e.titulo}` } }),
  ]);
  return true;
}
