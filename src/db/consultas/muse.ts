// Relatórios e posts da Muse (tabelas muse_relatorios e posts, criadas à mão no Neon: ver docs/muse).
// Elas ficam fora do schema do Drizzle, então as consultas são em SQL direto.
// Toda alteração feita por um sócio grava no histórico no mesmo lote.
import { sql } from "drizzle-orm";
import { PERFIL_POSTS, type DadosAprovarPost, type ItemMuse, type Post, type TipoMuse, type TurnoMuse } from "@/lib/regras/muse";
import { db } from "../index";
import { historico } from "../schema";

const DIAS_NA_LISTA = 30;

type LinhaEdicao = { data: string; turno: TurnoMuse; total: number; nao_lidos: number };
type LinhaRelatorio = {
  id: string;
  data: string;
  turno: TurnoMuse;
  tipo: TipoMuse;
  resumo: string;
  itens: ItemMuse[] | null;
  metricas: Record<string, number> | null;
  lido: boolean;
  lido_por: string | null;
  atualizado_em: string;
};

/** Envios dos últimos 30 dias, do mais novo para o mais antigo (tarde antes de manhã). */
export async function listarEdicoes() {
  const r = await db.execute<LinhaEdicao>(sql`
    SELECT data::text AS data, turno, count(*)::int AS total, count(*) FILTER (WHERE NOT lido)::int AS nao_lidos
      FROM muse_relatorios
     WHERE data >= (now() AT TIME ZONE 'America/Sao_Paulo')::date - ${DIAS_NA_LISTA}::int
     GROUP BY data, turno
     ORDER BY data DESC, turno DESC`);
  return r.rows.map((l) => ({ data: l.data, turno: l.turno, total: l.total, naoLidos: l.nao_lidos }));
}

const COLUNAS_RELATORIO = sql`id::text AS id, data::text AS data, turno, tipo, resumo, itens, metricas, lido, lido_por,
           atualizado_em::text AS atualizado_em`;

export async function listarRelatorios(data: string, turno: TurnoMuse) {
  const r = await db.execute<LinhaRelatorio>(sql`
    SELECT ${COLUNAS_RELATORIO} FROM muse_relatorios WHERE data = ${data}::date AND turno = ${turno}`);
  return r.rows.map(paraRelatorio);
}

/** Relatórios de um tipo nos últimos dias, do envio mais novo para o mais antigo. */
export async function listarRelatoriosDoTipo(tipo: TipoMuse, dias: number) {
  const r = await db.execute<LinhaRelatorio>(sql`
    SELECT ${COLUNAS_RELATORIO} FROM muse_relatorios
     WHERE tipo = ${tipo} AND data >= (now() AT TIME ZONE 'America/Sao_Paulo')::date - ${dias}::int
     ORDER BY data DESC, turno DESC`);
  return r.rows.map(paraRelatorio);
}

/** Relatórios com métricas dos últimos dias (todos os tipos), para tendências e comparação com o envio anterior. */
export async function listarHistorico(dias: number) {
  const r = await db.execute<LinhaRelatorio>(sql`
    SELECT ${COLUNAS_RELATORIO} FROM muse_relatorios
     WHERE metricas <> '{}'::jsonb AND data >= (now() AT TIME ZONE 'America/Sao_Paulo')::date - ${dias}::int
     ORDER BY data DESC, turno DESC
     LIMIT 300`);
  return r.rows.map(paraRelatorio);
}

function paraRelatorio(l: LinhaRelatorio) {
  return {
    id: l.id,
    data: l.data,
    turno: l.turno,
    tipo: l.tipo,
    resumo: l.resumo,
    itens: Array.isArray(l.itens) ? l.itens : [],
    metricas: l.metricas ?? {},
    lido: l.lido,
    lidoPor: l.lido_por,
    atualizadoEm: new Date(l.atualizado_em).toISOString(),
  };
}

export async function marcarLidos(data: string, turno: TurnoMuse, socio: { id: string; email: string }, descricao: string) {
  await db.batch([
    db.execute(sql`
      UPDATE muse_relatorios SET lido = true, lido_por = ${socio.email}
       WHERE data = ${data}::date AND turno = ${turno} AND NOT lido`),
    db.insert(historico).values({ atorTipo: "socio", atorId: socio.id, acao: "editou", entidade: "muse_relatorio", detalhes: { nome: descricao } }),
  ]);
}

/* ---------------- Posts ---------------- */
type LinhaPost = {
  id: string;
  rede: string;
  destino: string;
  texto: string;
  midia_url: string | null;
  tipo_midia: string | null;
  turno: TurnoMuse | null;
  data: string | null;
  status: Post["status"];
  post_url: string | null;
  published_at: string | null;
  erro: string | null;
  created_at: string;
};

/** Todos os da fila e os publicados ou com falha nos últimos dias. */
export async function listarPosts(dias: number): Promise<Post[]> {
  const r = await db.execute<LinhaPost>(sql`
    SELECT id, rede, destino, texto, midia_url, tipo_midia, turno, data::text AS data, status, post_url,
           published_at::text AS published_at, erro, created_at::text AS created_at
      FROM posts
     WHERE perfil = ${PERFIL_POSTS}
       AND (status = 'pending' OR updated_at >= now() - make_interval(days => ${dias}::int))
     ORDER BY data DESC NULLS LAST, created_at DESC
     LIMIT 200`);
  return r.rows.map((l) => ({
    id: l.id,
    rede: l.rede,
    destino: l.destino,
    texto: l.texto,
    midiaUrl: l.midia_url,
    tipoMidia: l.tipo_midia,
    turno: l.turno,
    data: l.data,
    status: l.status,
    postUrl: l.post_url,
    publicadoEm: l.published_at ? new Date(l.published_at).toISOString() : null,
    erro: l.erro,
    criadoEm: new Date(l.created_at).toISOString(),
  }));
}

/** Chaves das sugestões já aprovadas (viraram post) ou descartadas, guardadas no histórico. */
export async function listarSugestoesDecididas(dias: number): Promise<string[]> {
  const r = await db.execute<{ chave: string }>(sql`
    SELECT DISTINCT detalhes->>'sugestao' AS chave FROM historico
     WHERE entidade IN ('post', 'sugestao_muse') AND detalhes ? 'sugestao'
       AND criado_em >= now() - make_interval(days => ${dias}::int)`);
  return r.rows.map((l) => l.chave);
}

export async function criarPost(d: DadosAprovarPost, socioId: string, nome: string) {
  const id = crypto.randomUUID();
  await db.batch([
    db.execute(sql`
      INSERT INTO posts (id, perfil, rede, destino, texto, midia_url, tipo_midia, turno, data, status)
      VALUES (${id}, ${PERFIL_POSTS}, ${d.rede}, ${d.destino}, ${d.texto}, ${d.midiaUrl ?? null}, ${d.tipoMidia ?? null},
              ${d.turno}, ${d.data}::date, 'pending')`),
    db.insert(historico).values({
      atorTipo: "socio", atorId: socioId, acao: "aprovou", entidade: "post", entidadeId: id,
      detalhes: { nome, ...(d.sugestao ? { sugestao: d.sugestao } : {}) },
    }),
  ]);
  return id;
}

export async function descartarSugestao(chave: string, titulo: string, socioId: string) {
  await db.insert(historico).values({ atorTipo: "socio", atorId: socioId, acao: "recusou", entidade: "sugestao_muse", detalhes: { nome: titulo, sugestao: chave } });
}

/**
 * Tira da fila um post que a Muse ainda não publicou, e registra no histórico no mesmo comando.
 * Devolve false se ele já saiu da fila (a Muse publicou ou falhou nesse meio-tempo).
 */
export async function cancelarPost(id: string, socioId: string, nome: string) {
  const r = await db.execute<{ id: string }>(sql`
    WITH apagado AS (
      DELETE FROM posts WHERE id = ${id} AND perfil = ${PERFIL_POSTS} AND status = 'pending' RETURNING id
    )
    INSERT INTO historico (ator_tipo, ator_id, acao, entidade, entidade_id, detalhes)
    SELECT 'socio', ${socioId}::uuid, 'excluiu', 'post', apagado.id::uuid, ${JSON.stringify({ nome })}::jsonb FROM apagado
    RETURNING entidade_id AS id`);
  return r.rows.length > 0;
}
