// Números de caixa usados no Início, no Financeiro e em Nossa empresa.
// Vêm do extrato do banco (Inter). Sem o banco ligado, ficam zerados; na demonstração, de exemplo.
import "server-only";
import { lerBanco, type Saldo } from "./conexoes/banco";
import { meiExemplo, serieExemplo } from "./demonstracao";
import { serieMensal, type LancamentoBanco } from "./regras/financeiro";
import { limiteMei, situacaoMei } from "./regras/mei";

export type MesCaixa = { mes: string; entradas: number; saidas: number };
export type Caixa = {
  /** "inter": números reais; "desligado": banco ainda não ligado; "demo": exemplos; "erro": falhou a leitura. */
  fonte: "inter" | "demo" | "desligado" | "erro";
  erro: string | null;
  saldo: Saldo | null;
  extrato: LancamentoBanco[];
  serie: MesCaixa[];
  faturadoNoAno: number;
};

/** Primeiro dia do mês, `meses` meses antes do mês de `hoje`. */
export function inicioDoMesAntes(hoje: string, meses: number) {
  const [a, m] = hoje.slice(0, 7).split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 - meses, 1)).toISOString().slice(0, 10);
}

/** 12 meses de caixa até `hoje` (cobre o gráfico anual e o faturamento do ano para o MEI). */
export async function lerCaixa(hoje: string): Promise<Caixa> {
  const ano = hoje.slice(0, 4);
  try {
    const banco = await lerBanco(inicioDoMesAntes(hoje, 11), hoje);
    const exemplo = banco.tipo === "demo" ? serieExemplo() : null;
    const serie = exemplo ?? serieMensal(banco.extrato, 12, hoje).map(({ mes, entradas, saidas }) => ({ mes, entradas, saidas }));
    const faturadoNoAno =
      banco.tipo === "demo"
        ? (meiExemplo()?.faturadoNoAno ?? 0)
        : banco.extrato.filter((l) => l.tipo === "entrada" && l.data.startsWith(ano)).reduce((s, l) => s + l.valor, 0);
    return { fonte: banco.tipo, erro: null, saldo: banco.saldo, extrato: banco.extrato, serie, faturadoNoAno };
  } catch (e) {
    return {
      fonte: "erro",
      erro: e instanceof Error ? e.message : "Não foi possível ler o banco.",
      saldo: null,
      extrato: [],
      serie: serieMensal([], 12, hoje).map(({ mes, entradas, saidas }) => ({ mes, entradas, saidas })),
      faturadoNoAno: 0,
    };
  }
}

/** Teto do MEI no ano. Sem data de abertura cadastrada, considera o ano inteiro. */
export function meiDoAno(ano: number, faturado: number, abertura: string | null) {
  const data = abertura || meiExemplo()?.abertura || `${ano - 1}-01-01`;
  const limite = limiteMei(ano, new Date(`${data}T12:00:00`));
  return { limite, faturado, ...situacaoMei(faturado, limite) };
}
