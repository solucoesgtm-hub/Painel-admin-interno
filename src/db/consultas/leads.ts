// Consultas do funil de leads. Toda alteração grava também uma linha no histórico,
// no mesmo lote, para as duas coisas acontecerem juntas ou nenhuma acontecer.
import { and, asc, desc, eq, inArray, isNull, lt, notInArray, or, sql } from "drizzle-orm";
import { db } from "../index";
import { diagnosticos, historico, leads, planosIa, type Etapa, type NovoDiagnostico, type NovoLead } from "../schema";

/** Leads de todas as etapas, com o dono, prontos para montar as colunas do funil. */
export async function listarFunil() {
  return db.query.leads.findMany({
    with: {
      dono: { columns: { id: true, nome: true } },
      // Só o diagnóstico mais recente, para mostrar pontuação e veredito no card.
      diagnosticos: {
        columns: { pontuacao: true, veredito: true },
        orderBy: [desc(diagnosticos.criadoEm)],
        limit: 1,
      },
    },
    orderBy: [asc(leads.proximoPassoData)],
  });
}

/** Ficha de um lead com os diagnósticos, do mais recente para o mais antigo. */
export async function buscarLead(id: string) {
  return db.query.leads.findFirst({
    where: eq(leads.id, id),
    with: {
      dono: { columns: { id: true, nome: true } },
      diagnosticos: { orderBy: [desc(diagnosticos.criadoEm)] },
    },
  });
}

/** Leads abertos que estão na mesma etapa há mais de `dias` dias. */
export async function listarParados(dias = 7) {
  const limite = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  return db
    .select()
    .from(leads)
    .where(and(lt(leads.etapaDesde, limite), notInArray(leads.etapa, ["manutencao", "perdido"]), isNull(leads.arquivadoEm)));
}

export async function criarLead(dados: Omit<NovoLead, "id">, socioId: string) {
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(leads).values({ ...dados, id }),
    db.insert(historico).values({
      atorTipo: "socio",
      atorId: socioId,
      acao: "criou",
      entidade: "lead",
      entidadeId: id,
      detalhes: { nome: dados.nome },
    }),
  ]);
  return id;
}

/** Move o lead de etapa. Para "perdido", o motivo é obrigatório. */
export async function moverEtapa(
  leadId: string,
  etapa: Etapa,
  socioId: string,
  opcoes: { proximoPasso: string; proximoPassoData: string; motivoPerda?: string },
) {
  if (etapa === "perdido" && !opcoes.motivoPerda?.trim()) {
    throw new Error("Informe o motivo ao marcar um lead como perdido.");
  }
  await db.batch([
    db
      .update(leads)
      .set({
        etapa,
        etapaDesde: new Date(),
        proximoPasso: opcoes.proximoPasso,
        proximoPassoData: opcoes.proximoPassoData,
        motivoPerda: etapa === "perdido" ? opcoes.motivoPerda : null,
      })
      .where(eq(leads.id, leadId)),
    db.insert(historico).values({
      atorTipo: "socio",
      atorId: socioId,
      acao: "moveu_etapa",
      entidade: "lead",
      entidadeId: leadId,
      detalhes: { etapa, motivoPerda: opcoes.motivoPerda ?? null },
    }),
  ]);
}

/** Arquiva o lead (sai do funil) ou devolve ao funil. */
export async function arquivarLead(leadId: string, arquivar: boolean, socioId: string, nome: string) {
  await db.batch([
    db.update(leads).set({ arquivadoEm: arquivar ? new Date() : null }).where(eq(leads.id, leadId)),
    db.insert(historico).values({
      atorTipo: "socio",
      atorId: socioId,
      acao: "editou",
      entidade: "lead",
      entidadeId: leadId,
      detalhes: { nome, arquivado: arquivar },
    }),
  ]);
}

/**
 * Exclusão definitiva (LGPD): apaga o lead, os diagnósticos, as gerações da IA e as linhas do
 * histórico que citam o lead. Contratos e projetos ficam, sem o vínculo. O custo da IA continua
 * no teto do mês, como "uso_ia" sem nome do lead, na data original. Tudo num lote só.
 */
export async function excluirLeadDeVez(leadId: string, socioId: string) {
  const [diags, planos] = await Promise.all([
    db.select({ id: diagnosticos.id }).from(diagnosticos).where(eq(diagnosticos.leadId, leadId)),
    db
      .select({ id: planosIa.id, modelo: planosIa.modelo, custoCentavos: planosIa.custoCentavos, criadoEm: planosIa.criadoEm })
      .from(planosIa)
      .where(eq(planosIa.leadId, leadId)),
  ]);
  const ids = [leadId, ...diags.map((d) => d.id), ...planos.map((p) => p.id)];
  const custos = planos.filter((p) => p.custoCentavos > 0);
  await db.batch([
    db.delete(historico).where(and(sql`${historico.entidade} <> 'uso_ia'`, or(inArray(historico.entidadeId, ids), sql`${historico.detalhes}->>'leadId' = ${leadId}`))),
    db.delete(leads).where(eq(leads.id, leadId)),
    db.insert(historico).values({
      atorTipo: "socio",
      atorId: socioId,
      acao: "excluiu",
      entidade: "lead",
      // Sem nome nem id: depois da exclusão, nada aqui identifica o titular.
      detalhes: { nome: "Lead excluído de vez (LGPD)" },
    }),
    ...(custos.length
      ? [
          db.insert(historico).values(
            custos.map((p) => ({
              atorTipo: "sistema" as const,
              acao: "executou",
              entidade: "uso_ia",
              detalhes: { nome: "Relatório do lead (lead excluído)", modelo: p.modelo, custoCentavos: p.custoCentavos },
              criadoEm: p.criadoEm,
            })),
          ),
        ]
      : []),
  ]);
}

/** Edita os dados do lead. O histórico guarda quais campos mudaram. */
export async function atualizarLead(leadId: string, dados: Partial<Omit<NovoLead, "id">>, socioId: string) {
  await db.batch([
    db.update(leads).set(dados).where(eq(leads.id, leadId)),
    db.insert(historico).values({
      atorTipo: "socio",
      atorId: socioId,
      acao: "editou",
      entidade: "lead",
      entidadeId: leadId,
      detalhes: { nome: dados.nome ?? null, campos: Object.keys(dados) },
    }),
  ]);
}

/** Diagnósticos de um lead, do mais recente para o mais antigo, com o nome de quem fez. */
export async function listarDiagnosticos(leadId: string) {
  return db.query.diagnosticos.findMany({
    where: eq(diagnosticos.leadId, leadId),
    orderBy: [desc(diagnosticos.criadoEm)],
    with: { autor: { columns: { nome: true } } },
  });
}

export async function salvarDiagnostico(dados: Omit<NovoDiagnostico, "id">, leadNome?: string) {
  const id = crypto.randomUUID();
  await db.batch([
    db.insert(diagnosticos).values({ ...dados, id }),
    db.insert(historico).values({
      atorTipo: "socio",
      atorId: dados.criadoPor,
      acao: "criou",
      entidade: "diagnostico",
      entidadeId: id,
      detalhes: { nome: leadNome ?? null, leadId: dados.leadId, veredito: dados.veredito, pontuacao: dados.pontuacao },
    }),
  ]);
  return id;
}
