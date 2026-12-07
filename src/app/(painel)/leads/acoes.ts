"use server";
// Server actions do funil. Toda ação confere o login e valida a entrada com Zod.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { esquemaEditarLead, esquemaMoverEtapa, esquemaNovoLead } from "@/lib/regras/funil";
import { arquivarLead, atualizarLead, criarLead, excluirLeadDeVez, moverLead } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

export type Resultado = { ok: true; id?: string } | { ok: false; erros: Record<string, string>; mensagem: string };

export async function acaoCriarLead(dados: unknown): Promise<Resultado> {
  const socio = await exigirSocio();
  const r = esquemaNovoLead.safeParse(dados);
  if (!r.success) {
    const erros: Record<string, string> = {};
    for (const i of r.error.issues) erros[String(i.path[0])] ??= i.message;
    return { ok: false, erros, mensagem: "Confira os campos destacados." };
  }
  try {
    const id = await criarLead(r.data, socio);
    revalidatePath("/leads");
    revalidatePath("/");
    return { ok: true, id };
  } catch {
    return { ok: false, erros: {}, mensagem: "Não foi possível salvar o lead. Tente de novo." };
  }
}

export async function acaoMoverLead(dados: unknown): Promise<Resultado> {
  const socio = await exigirSocio();
  const r = esquemaMoverEtapa.safeParse(dados);
  if (!r.success) {
    return { ok: false, erros: { motivoPerda: r.error.issues[0]?.message ?? "" }, mensagem: r.error.issues[0]?.message ?? "Dados inválidos." };
  }
  try {
    await moverLead(r.data.leadId, r.data.etapa, socio, r.data.motivoPerda);
    revalidatePath("/leads");
    revalidatePath("/");
    return { ok: true };
  } catch {
    return { ok: false, erros: {}, mensagem: "Não foi possível mover o card. Tente de novo." };
  }
}

export async function acaoEditarLead(dados: unknown): Promise<Resultado> {
  const socio = await exigirSocio();
  const r = esquemaEditarLead.safeParse(dados);
  if (!r.success) {
    const erros: Record<string, string> = {};
    for (const i of r.error.issues) erros[String(i.path[0])] ??= i.message;
    return { ok: false, erros, mensagem: "Confira os campos destacados." };
  }
  try {
    await atualizarLead(r.data, socio);
    revalidatePath("/leads");
    revalidatePath(`/leads/${r.data.leadId}`);
    revalidatePath("/");
    return { ok: true };
  } catch {
    return { ok: false, erros: {}, mensagem: "Não foi possível salvar as alterações. Tente de novo." };
  }
}

/** Exclui de vez um lead arquivado (pedido do titular dos dados, LGPD). */
export async function acaoExcluirLeadDeVez(dados: unknown): Promise<Resultado> {
  const socio = await exigirSocio();
  const r = z.object({ leadId: z.string().min(1).max(64) }).safeParse(dados);
  if (!r.success) return { ok: false, erros: {}, mensagem: "Lead inválido." };
  try {
    await excluirLeadDeVez(r.data.leadId, socio);
    revalidatePath("/leads");
    revalidatePath("/");
    return { ok: true };
  } catch (e) {
    const mensagem = e instanceof Error && e.message.startsWith("Arquive") ? e.message : "Não foi possível excluir o lead. Tente de novo.";
    return { ok: false, erros: {}, mensagem };
  }
}

/** Arquiva o lead (sai do funil e das contas, a ficha continua) ou devolve ao funil. */
export async function acaoArquivarLead(dados: unknown): Promise<Resultado> {
  const socio = await exigirSocio();
  const r = z.object({ leadId: z.string().min(1).max(64), arquivar: z.boolean() }).safeParse(dados);
  if (!r.success) return { ok: false, erros: {}, mensagem: "Lead inválido." };
  try {
    await arquivarLead(r.data.leadId, r.data.arquivar, socio);
    revalidatePath("/leads");
    revalidatePath(`/leads/${r.data.leadId}`);
    revalidatePath("/");
    return { ok: true };
  } catch {
    return { ok: false, erros: {}, mensagem: "Não foi possível arquivar o lead. Tente de novo." };
  }
}
