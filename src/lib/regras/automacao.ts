// Tela de Automação: o que roda sozinho (Muse, rotina das 6h e IA) e o que espera um sócio.
// Tudo puro, com testes em automacao.test.ts.
import type { FinalidadeIa } from "./ia";
import type { ItemMuse, RelatorioMuse } from "./muse";

/** Horários fixos (hora de Brasília) de cada rotina. */
export const HORARIOS_MUSE = [9, 16];
export const HORARIOS_RADAR = [6];

/** Brasília não tem horário de verão desde 2019: UTC−3 o ano todo. */
const FUSO_HORAS = -3;
const HORA = 3_600_000;

/**
 * O último horário da rotina que já deveria ter rodado, deixando `folgaMin` minutos para a
 * execução terminar. Ex.: às 11h20, com horários 9h e 16h, é hoje às 9h.
 */
export function ultimoHorarioEsperado(agora: Date, horas: number[], folgaMin = 60): Date {
  const ref = agora.getTime() - folgaMin * 60_000;
  const local = new Date(ref + FUSO_HORAS * HORA);
  for (let d = 0; d <= 1; d++) {
    const base = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - d);
    const vistos = horas.map((h) => base + (h - FUSO_HORAS) * HORA).filter((t) => t <= ref);
    if (vistos.length) return new Date(Math.max(...vistos));
  }
  // Só acontece com a lista de horas vazia.
  return new Date(ref);
}

export type SituacaoRotina = "em_dia" | "atrasada" | "sem_registro";

/**
 * Em dia quando a última execução é do último horário esperado (aceita até 1 h antes:
 * a Muse às vezes manda às 8h58).
 */
export function situacaoRotina(ultima: string | null, agora: Date, horas: number[]): SituacaoRotina {
  if (!ultima) return "sem_registro";
  const esperado = ultimoHorarioEsperado(agora, horas).getTime();
  return new Date(ultima).getTime() >= esperado - HORA ? "em_dia" : "atrasada";
}

/** A finalidade de um uso de IA pelo nome gravado no histórico ("Escopo de contrato — …"). */
export function finalidadeDoUso(nome: string): FinalidadeIa | null {
  if (/^escopo de contrato/i.test(nome)) return "contrato";
  if (/^análise de edital/i.test(nome)) return "edital";
  if (/^relatório/i.test(nome)) return "diagnostico";
  return null;
}

export type UsoIa = { nome: string; custoBRL: number; em: string };
export type ResumoUso = { custoMes: number; ultima: string | null; usosMes: number };

/** Custo no mês e último uso de cada finalidade da IA. */
export function resumoUsoIa(usos: UsoIa[], inicioMes: Date): Record<FinalidadeIa, ResumoUso> {
  const r: Record<FinalidadeIa, ResumoUso> = {
    diagnostico: { custoMes: 0, ultima: null, usosMes: 0 },
    edital: { custoMes: 0, ultima: null, usosMes: 0 },
    contrato: { custoMes: 0, ultima: null, usosMes: 0 },
  };
  for (const u of usos) {
    const f = finalidadeDoUso(u.nome);
    if (!f) continue;
    const alvo = r[f];
    if (!alvo.ultima || u.em > alvo.ultima) alvo.ultima = u.em;
    if (new Date(u.em) >= inicioMes) {
      alvo.custoMes += u.custoBRL;
      alvo.usosMes += 1;
    }
  }
  for (const v of Object.values(r)) v.custoMes = Math.round(v.custoMes * 100) / 100;
  return r;
}

/**
 * O que os relatórios mais recentes da Muse deixam para um sócio decidir:
 * e-mails de prioridade alta e campanhas criadas por ela aguardando aprovação.
 */
export function pendenciasDaMuse(email: RelatorioMuse | null, anuncios: RelatorioMuse | null): { emails: ItemMuse[]; campanhas: ItemMuse[] } {
  return {
    emails: (email?.itens ?? []).filter((i) => i.prioridade === "alta"),
    campanhas: (anuncios?.itens ?? []).filter((i) => /aguardando/i.test(i.status ?? "")),
  };
}

/** O relatório mais recente da lista (por data e turno). */
export function maisRecente(relatorios: RelatorioMuse[]): RelatorioMuse | null {
  return [...relatorios].sort((a, b) => b.data.localeCompare(a.data) || b.turno.localeCompare(a.turno))[0] ?? null;
}
