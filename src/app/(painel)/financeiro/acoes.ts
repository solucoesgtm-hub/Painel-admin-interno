"use server";
// Lançamentos do financeiro: criar, editar, excluir e dar baixa em mensalidade.
// Toda ação confere o login e valida com Zod.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { esquemaLancamento } from "@/lib/regras/lancamentos";
import { excluirLancamento, listarContratos, listarPagamentosMensalidade, salvarLancamento } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

export type ResultadoLancamento = { ok: true } | { ok: false; erros: Record<string, string>; mensagem: string };

function revalidar() {
  revalidatePath("/financeiro");
  revalidatePath("/empresa");
  revalidatePath("/leads", "layout");
  revalidatePath("/");
}

export async function acaoSalvarLancamento(dados: unknown): Promise<ResultadoLancamento> {
  const socio = await exigirSocio();
  const r = esquemaLancamento.safeParse(dados);
  if (!r.success) {
    const erros: Record<string, string> = {};
    for (const i of r.error.issues) erros[String(i.path[0])] ??= i.message;
    return { ok: false, erros, mensagem: "Confira os campos destacados." };
  }
  const d = r.data;
  try {
    if (d.contratoId) {
      const contrato = (await listarContratos()).find((c) => c.id === d.contratoId);
      if (!contrato) return { ok: false, erros: { contratoId: "Contrato não encontrado." }, mensagem: "Confira os campos destacados." };
      d.cliente ||= contrato.cliente;
    }
    if (d.mensalidade) {
      const outro = (await listarPagamentosMensalidade()).find((p) => p.contratoId === d.contratoId && p.mensalidade === d.mensalidade && p.id !== d.id);
      if (outro) return { ok: false, erros: {}, mensagem: "Essa mensalidade já foi marcada como paga. Atualize a página." };
    }
    const id = await salvarLancamento(d, socio);
    if (!id) return { ok: false, erros: {}, mensagem: "Lançamento não encontrado." };
    revalidar();
    return { ok: true };
  } catch {
    return { ok: false, erros: {}, mensagem: "Não foi possível salvar o lançamento. Tente de novo." };
  }
}

export async function acaoExcluirLancamento(dados: unknown): Promise<ResultadoLancamento> {
  const socio = await exigirSocio();
  const r = z.object({ id: z.string().min(1).max(64) }).safeParse(dados);
  if (!r.success) return { ok: false, erros: {}, mensagem: "Lançamento inválido." };
  const feito = await excluirLancamento(r.data.id, socio).catch(() => false);
  if (!feito) return { ok: false, erros: {}, mensagem: "Não foi possível excluir o lançamento." };
  revalidar();
  return { ok: true };
}
