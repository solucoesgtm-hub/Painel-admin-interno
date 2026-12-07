// Números de caixa usados no Início, no Financeiro e em Nossa empresa.
// Vêm dos lançamentos feitos à mão no painel e do extrato do banco (Inter), juntos e sem contar
// duas vezes o mesmo dinheiro. Na demonstração, o histórico anterior ao mês atual é de exemplo.
import "server-only";
import { lerBanco, type Saldo } from "./conexoes/banco";
import { meiExemplo, serieExemplo } from "./demonstracao";
import { conciliar, serieMensal, type LancamentoBanco } from "./regras/financeiro";
import { cobrancasDosContratos, faturamentoDoAno, juntarComBanco, type Cobranca, type LancamentoCaixa } from "./regras/lancamentos";
import { limiteMei, situacaoMei } from "./regras/mei";
import { listarLancamentos, listarPagamentosMensalidade } from "./repositorio";
import type { ContratoCliente } from "./regras/empresa";

export type MesCaixa = { mes: string; entradas: number; saidas: number };
export type Caixa = {
  /** Situação do banco. "inter": extrato real; "desligado": ainda não ligado; "demo": exemplos; "erro": falhou a leitura. */
  fonte: "inter" | "demo" | "desligado" | "erro";
  erro: string | null;
  saldo: Saldo | null;
  /** Lançamentos manuais + extrato do banco, dos mais recentes para os mais antigos. */
  extrato: LancamentoCaixa[];
  serie: MesCaixa[];
  faturadoNoAno: number;
  /** Quantos lançamentos manuais entraram nas contas. */
  manuais: number;
};

/** Primeiro dia do mês, `meses` meses antes do mês de `hoje`. */
export function inicioDoMesAntes(hoje: string, meses: number) {
  const [a, m] = hoje.slice(0, 7).split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 - meses, 1)).toISOString().slice(0, 10);
}

/** 12 meses de caixa até `hoje` (cobre o gráfico anual e o faturamento do ano para o MEI). */
export async function lerCaixa(hoje: string): Promise<Caixa> {
  const de = inicioDoMesAntes(hoje, 11);
  const manuais = await listarLancamentos(de, hoje);
  let banco: { tipo: Caixa["fonte"]; saldo: Saldo | null; extrato: LancamentoBanco[] };
  let erro: string | null = null;
  try {
    banco = await lerBanco(de, hoje);
  } catch (e) {
    erro = e instanceof Error ? e.message : "Não foi possível ler o banco.";
    banco = { tipo: "erro", saldo: null, extrato: [] };
  }
  const extrato = juntarComBanco(manuais, banco.extrato);
  let serie: MesCaixa[] = serieMensal(extrato, 12, hoje).map(({ mes, entradas, saidas }) => ({ mes, entradas, saidas }));
  let faturadoNoAno = faturamentoDoAno(extrato, hoje.slice(0, 4));
  const exemplo = banco.tipo === "demo" ? serieExemplo() : null;
  if (exemplo) {
    // Demonstração: os 11 meses anteriores somam os números de exemplo; o mês atual é o que foi lançado.
    serie = serie.map((m, i) => (i < 11 && exemplo[i + 1] ? { ...m, entradas: m.entradas + exemplo[i + 1]!.entradas, saidas: m.saidas + exemplo[i + 1]!.saidas } : m));
    faturadoNoAno = meiExemplo()?.faturadoNoAno ?? faturadoNoAno;
  }
  return { fonte: banco.tipo, erro, saldo: banco.saldo, extrato, serie, faturadoNoAno, manuais: manuais.length };
}

/**
 * Mensalidades dos contratos (desde o cadastro, até 12 meses) com as baixas manuais e a conciliação
 * automática com as entradas do banco. Devolve também o extrato com as entradas conciliadas marcadas.
 */
export async function lerMensalidades(hoje: string, contratos: ContratoCliente[], caixa: Caixa) {
  const pagamentos = await listarPagamentosMensalidade();
  const base = cobrancasDosContratos(contratos, pagamentos, hoje);
  // Só o que veio do banco concilia sozinho; o manual já diz qual mensalidade pagou.
  const { lancamentos, cobrancas } = conciliar(
    caixa.extrato.filter((l) => l.origem === "banco"),
    base,
  );
  const conciliados = new Map(lancamentos.map((l) => [l.id, l]));
  const extrato = caixa.extrato.map((l) => conciliados.get(l.id) ?? l);
  // Pagas pelo banco (sem baixa manual) ficam marcadas para a tela explicar de onde veio.
  const cobrancasFinais: (Cobranca & { pelaConciliacao: boolean })[] = cobrancas.map((c) => ({ ...c, pelaConciliacao: !!c.pagoEm && !c.pagamentoId }));
  return { cobrancas: cobrancasFinais, extrato, pagamentos };
}

/** Teto do MEI no ano. Sem data de abertura cadastrada, considera o ano inteiro. */
export function meiDoAno(ano: number, faturado: number, abertura: string | null) {
  const data = abertura || meiExemplo()?.abertura || `${ano - 1}-01-01`;
  const limite = limiteMei(ano, new Date(`${data}T12:00:00`));
  return { limite, faturado, ...situacaoMei(faturado, limite) };
}
