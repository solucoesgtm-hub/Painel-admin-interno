// Planilha do contador: lançamentos do mês (feitos no painel + extrato do banco, sem repetição)
// em CSV (";" e vírgula decimal, abre no Excel em português).
import { lerBanco } from "@/lib/conexoes/banco";
import { hojeISO } from "@/lib/formato";
import { categoriaSaida, conciliar, planilhaContador } from "@/lib/regras/financeiro";
import { cobrancasDosContratos, juntarComBanco } from "@/lib/regras/lancamentos";
import { listarContratos, listarLancamentos, listarPagamentosMensalidade } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  await exigirSocio();
  const pedido = new URL(req.url).searchParams.get("mes") ?? "";
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(pedido) ? pedido : hojeISO().slice(0, 7);
  const [a, m] = mes.split("-").map(Number) as [number, number];
  const ultimo = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
  const hoje = hojeISO();
  const ate = ultimo < hoje ? ultimo : hoje;
  try {
    const [manuais, contratos, pagamentos] = await Promise.all([listarLancamentos(`${mes}-01`, ate), listarContratos(), listarPagamentosMensalidade()]);
    // Sem o banco (desligado ou fora do ar), a planilha sai só com o que foi lançado no painel.
    const banco = await lerBanco(`${mes}-01`, ate).catch(() => ({ extrato: [] }));
    const juntos = juntarComBanco(manuais, banco.extrato)
      .filter((l) => l.data.startsWith(mes))
      .map((l) => ({
        ...l,
        categoria: l.tipo === "saida" ? (l.categoria ?? categoriaSaida(l.descricao)) : l.categoria,
        comprovante: l.manual?.comprovante ?? "",
      }));
    const cobrancas = cobrancasDosContratos(contratos, pagamentos, ate);
    const { lancamentos } = conciliar(juntos.filter((l) => l.origem === "banco"), cobrancas);
    const conciliados = new Map(lancamentos.map((l) => [l.id, l]));
    const linhas = juntos.map((l) => conciliados.get(l.id) ?? l);
    // BOM no início para o Excel reconhecer os acentos.
    return new Response(`﻿${planilhaContador(linhas)}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="gtm-lancamentos-${mes}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return new Response(e instanceof Error ? e.message : "Não foi possível montar a planilha.", { status: 502 });
  }
}
