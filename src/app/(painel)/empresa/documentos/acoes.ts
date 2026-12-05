"use server";
// Documentos da GTM: cadastrar, editar e excluir. Toda ação confere o login e valida com Zod.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { esquemaDocumento } from "@/lib/regras/documentos";
import { excluirDocumento, salvarDocumento } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

export type ResultadoDocumento = { ok: true } | { ok: false; erros: Record<string, string>; mensagem: string };

function revalidar() {
  revalidatePath("/empresa/documentos");
  revalidatePath("/empresa");
  revalidatePath("/editais", "layout");
  revalidatePath("/");
}

export async function acaoSalvarDocumento(dados: unknown): Promise<ResultadoDocumento> {
  const socio = await exigirSocio();
  const r = esquemaDocumento.safeParse(dados);
  if (!r.success) {
    const erros: Record<string, string> = {};
    for (const i of r.error.issues) erros[String(i.path[0])] ??= i.message;
    return { ok: false, erros, mensagem: "Confira os campos destacados." };
  }
  try {
    const id = await salvarDocumento(r.data, socio);
    if (!id) return { ok: false, erros: {}, mensagem: "Documento não encontrado." };
    revalidar();
    return { ok: true };
  } catch {
    return { ok: false, erros: {}, mensagem: "Não foi possível salvar o documento. Tente de novo." };
  }
}

export async function acaoExcluirDocumento(dados: unknown): Promise<ResultadoDocumento> {
  const socio = await exigirSocio();
  const r = z.object({ id: z.string().min(1).max(64) }).safeParse(dados);
  if (!r.success) return { ok: false, erros: {}, mensagem: "Documento inválido." };
  const feito = await excluirDocumento(r.data.id, socio).catch(() => false);
  if (!feito) return { ok: false, erros: {}, mensagem: "Não foi possível excluir o documento." };
  revalidar();
  return { ok: true };
}
