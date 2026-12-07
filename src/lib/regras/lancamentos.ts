// Lançamentos feitos à mão no financeiro (entradas e saídas fora do banco ou antes dele estar ligado),
// mensalidades dos contratos com baixa manual e a junção com o extrato do Inter sem contar duas vezes.
// Tudo puro, com testes em lancamentos.test.ts.
import { z } from "zod";
import type { CobrancaMensal, LancamentoBanco } from "./financeiro";

export type TipoLancamento = "entrada" | "saida";

export type LancamentoManual = {
  id: string;
  tipo: TipoLancamento;
  valor: number;
  data: string; // AAAA-MM-DD
  descricao: string;
  categoria: string;
  contratoId: string | null;
  cliente: string;
  /** Mês da mensalidade paga (AAAA-MM), quando o lançamento é a baixa de uma mensalidade. */
  mensalidade: string | null;
  /** Link do comprovante (Drive, banco, nota). */
  comprovante: string;
  observacoes: string;
  criadoPor: string | null;
  criadoEm: string;
};

export const CATEGORIAS_ENTRADA = ["Mensalidade", "Implantação", "Edital ou fomento", "Aporte dos sócios", "Outras entradas"] as const;
export const CATEGORIAS_SAIDA = [
  "Impostos",
  "IA",
  "Infraestrutura",
  "Ferramentas",
  "Deslocamento",
  "Tarifas bancárias",
  "Marketing",
  "Retirada dos sócios",
  "Outros",
] as const;
/** Entradas que não são faturamento (não contam para o teto do MEI). */
export const ENTRADAS_FORA_DO_FATURAMENTO = ["Aporte dos sócios"];

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
/** "2026-11" → "nov/2026" */
export const nomeMes = (competencia: string) => `${MESES[Number(competencia.slice(5, 7)) - 1]}/${competencia.slice(0, 4)}`;

export const categoriasDo = (tipo: TipoLancamento): readonly string[] => (tipo === "entrada" ? CATEGORIAS_ENTRADA : CATEGORIAS_SAIDA);

/** Lê valores em reais: "1.250,00", "1250,5", "1250.50" ou número. Devolve null quando vazio, NaN quando inválido. */
export function lerReais(v: unknown): number | null {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return Number.NaN;
  const t = v.trim().replace(/^R\$\s*/i, "");
  if (!t) return null;
  return Number(/,\d{1,2}$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, ""));
}

const textoOpcional = (max: number) => z.string().trim().max(max, `Use no máximo ${max} caracteres.`).default("");

export const esquemaLancamento = z
  .object({
    id: z.string().optional(),
    tipo: z.enum(["entrada", "saida"], { message: "Escolha entrada ou saída." }),
    valor: z
      .unknown()
      .transform((v, ctx) => {
        const n = lerReais(v);
        if (n === null || !Number.isFinite(n) || n <= 0 || n > 1e9) {
          ctx.addIssue({ code: "custom", message: "Informe um valor maior que zero, como 290,00." });
          return z.NEVER;
        }
        return Math.round(n * 100) / 100;
      }),
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
    descricao: z.string().trim().min(2, "Descreva o lançamento.").max(200, "Use no máximo 200 caracteres."),
    categoria: z.string().trim().min(1, "Escolha a categoria."),
    contratoId: z
      .string()
      .optional()
      .transform((v) => (v ? v : null)),
    cliente: textoOpcional(120),
    mensalidade: z
      .string()
      .regex(/^(\d{4}-(0[1-9]|1[0-2]))?$/, "Mês inválido.")
      .optional()
      .transform((v) => v || null),
    comprovante: z
      .string()
      .trim()
      .max(500, "Link longo demais.")
      .refine((v) => !v || /^https?:\/\/\S+$/i.test(v), "Cole um link começando com https://.")
      .default(""),
    observacoes: textoOpcional(500),
  })
  .superRefine((d, ctx) => {
    if (!categoriasDo(d.tipo).includes(d.categoria)) ctx.addIssue({ code: "custom", path: ["categoria"], message: "Categoria inválida para esse tipo." });
    if (d.mensalidade && (d.tipo !== "entrada" || !d.contratoId)) ctx.addIssue({ code: "custom", path: ["mensalidade"], message: "Mensalidade precisa de um contrato." });
  });
export type DadosLancamento = z.infer<typeof esquemaLancamento>;

/* ---------------- Junção com o extrato do banco ---------------- */

export type LancamentoCaixa = LancamentoBanco & {
  origem: "manual" | "banco";
  /** Lançamento manual que também apareceu no extrato do banco (contado uma vez só). */
  noBanco: boolean;
  manual?: LancamentoManual;
};

const diasEntre = (a: string, b: string) => Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000;

/**
 * Junta os lançamentos manuais com o extrato. Um item do banco com o mesmo tipo e valor (até 1 centavo)
 * e data até `folgaDias` de um lançamento manual é o mesmo dinheiro: fica só o manual, marcado
 * "no banco". Cada item do banco cobre no máximo um manual (o de data mais próxima).
 */
export function juntarComBanco(manuais: LancamentoManual[], extrato: LancamentoBanco[], folgaDias = 3): LancamentoCaixa[] {
  const usados = new Set<string>();
  const doManual: LancamentoCaixa[] = [...manuais]
    .sort((a, b) => a.data.localeCompare(b.data) || a.criadoEm.localeCompare(b.criadoEm))
    .map((m) => {
      const par = extrato
        .filter((l) => !usados.has(l.id) && l.tipo === m.tipo && Math.abs(l.valor - m.valor) < 0.01 && diasEntre(l.data, m.data) <= folgaDias)
        .sort((a, b) => diasEntre(a.data, m.data) - diasEntre(b.data, m.data))[0];
      if (par) usados.add(par.id);
      return {
        id: `manual-${m.id}`,
        data: m.data,
        descricao: m.descricao,
        valor: m.valor,
        tipo: m.tipo,
        categoria: m.categoria,
        conciliadoCom: m.mensalidade ? `Mensalidade — ${m.cliente.replace(/\s*\(exemplo\)$/, "")}` : null,
        origem: "manual",
        noBanco: !!par,
        manual: m,
      };
    });
  const doBanco: LancamentoCaixa[] = extrato.filter((l) => !usados.has(l.id)).map((l) => ({ ...l, origem: "banco", noBanco: true }));
  return [...doManual, ...doBanco].sort((a, b) => b.data.localeCompare(a.data));
}

/** Faturamento (entradas que contam para o MEI) de um ano. */
export function faturamentoDoAno(lancamentos: Pick<LancamentoBanco, "tipo" | "data" | "valor" | "categoria">[], ano: string) {
  const total = lancamentos
    .filter((l) => l.tipo === "entrada" && l.data.startsWith(ano) && !ENTRADAS_FORA_DO_FATURAMENTO.includes(l.categoria ?? ""))
    .reduce((s, l) => s + l.valor, 0);
  return Math.round(total * 100) / 100;
}

/* ---------------- Mensalidades dos contratos ---------------- */

export type Cobranca = CobrancaMensal & { contratoId: string; competencia: string; pagamentoId: string | null };

const mesMais = (mes: string, n: number) => {
  const [a, m] = mes.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(a, m - 1 + n, 1)).toISOString().slice(0, 7);
};

/**
 * Uma cobrança por mês para cada contrato vigente com mensalidade, do mês de início (ou do mês em
 * que o contrato foi cadastrado no painel, o que vier depois) até o mês de `hoje`, olhando no máximo
 * `meses` para trás. Vence no dia do início do contrato. Paga quando há lançamento de baixa daquele mês.
 */
export function cobrancasDosContratos(
  contratos: { id: string; cliente: string; produto: string; inicio: string; fim: string; valorMensal: number; situacao: string; criadoEm?: string | null }[],
  pagamentos: Pick<LancamentoManual, "id" | "contratoId" | "mensalidade" | "data">[],
  hoje: string,
  meses = 12,
): Cobranca[] {
  const mesAtual = hoje.slice(0, 7);
  const limite = mesMais(mesAtual, -(meses - 1));
  const lista: Cobranca[] = [];
  for (const c of contratos) {
    if (c.situacao !== "vigente" || !(c.valorMensal > 0)) continue;
    const desde = [c.inicio.slice(0, 7), c.criadoEm?.slice(0, 7) ?? "", limite].sort().at(-1)!;
    const ate = [c.fim.slice(0, 7), mesAtual].sort()[0]!;
    for (let mes = desde; mes <= ate; mes = mesMais(mes, 1)) {
      const [a, m] = mes.split("-").map(Number) as [number, number];
      const dia = Math.min(Number(c.inicio.slice(8, 10)) || 10, new Date(Date.UTC(a, m, 0)).getUTCDate());
      const pago = pagamentos.find((p) => p.contratoId === c.id && p.mensalidade === mes);
      lista.push({
        id: `${c.id}-${mes}`,
        contratoId: c.id,
        competencia: mes,
        cliente: c.cliente,
        produto: c.produto,
        valor: c.valorMensal,
        vencimento: `${mes}-${String(dia).padStart(2, "0")}`,
        pagoEm: pago?.data ?? null,
        pagamentoId: pago?.id ?? null,
      });
    }
  }
  return lista.sort((x, y) => x.vencimento.localeCompare(y.vencimento) || x.cliente.localeCompare(y.cliente));
}

/** Para a tela: as do mês de `hoje` e as de meses anteriores ainda sem pagamento. */
export const cobrancasParaMostrar = <T extends Pick<Cobranca, "competencia" | "pagoEm">>(lista: T[], hoje: string) =>
  lista.filter((c) => c.competencia === hoje.slice(0, 7) || !c.pagoEm);
