// Relatórios da Muse (tabela muse_relatorios, criada à mão no Neon: ver docs/muse).
// Ela fica fora do schema do Drizzle, então as consultas são em SQL direto.
// Marcar como lido grava no histórico no mesmo lote.
import { sql } from "drizzle-orm";
import type { ItemMuse, TipoMuse, TurnoMuse } from "@/lib/regras/muse";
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

export async function listarRelatorios(data: string, turno: TurnoMuse) {
  const r = await db.execute<LinhaRelatorio>(sql`
    SELECT id::text AS id, data::text AS data, turno, tipo, resumo, itens, metricas, lido, lido_por,
           atualizado_em::text AS atualizado_em
      FROM muse_relatorios
     WHERE data = ${data}::date AND turno = ${turno}`);
  return r.rows.map((l) => ({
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
  }));
}

export async function marcarLidos(data: string, turno: TurnoMuse, socio: { id: string; email: string }, descricao: string) {
  await db.batch([
    db.execute(sql`
      UPDATE muse_relatorios SET lido = true, lido_por = ${socio.email}
       WHERE data = ${data}::date AND turno = ${turno} AND NOT lido`),
    db.insert(historico).values({ atorTipo: "socio", atorId: socio.id, acao: "editou", entidade: "muse_relatorio", detalhes: { nome: descricao } }),
  ]);
}
