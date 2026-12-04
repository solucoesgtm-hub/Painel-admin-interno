"use server";
// Posts da GTM: um sócio aprova (a partir de uma sugestão da Muse ou do zero), descarta sugestões
// e tira da fila o que ainda não foi publicado. Quem publica é a Muse, pela rota /api/muse/posts.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { dataCurta, hojeISO } from "@/lib/formato";
import { esquemaAprovarPost, esquemaDescartar, NOME_REDE, NOME_TURNO } from "@/lib/regras/muse";
import { aprovarPostMuse, cancelarPostMuse, descartarSugestaoMuse } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

type Resposta = { ok: true } | { ok: false; mensagem: string; erros?: Record<string, string> };
const falha = (e: unknown, padrao: string): Resposta => ({ ok: false, mensagem: e instanceof Error ? e.message : padrao });

export async function acaoAprovarPost(dados: unknown): Promise<Resposta> {
  const socio = await exigirSocio();
  const r = esquemaAprovarPost.safeParse(dados);
  if (!r.success) {
    const erros: Record<string, string> = {};
    for (const i of r.error.issues) erros[String(i.path[0])] ??= i.message;
    return { ok: false, mensagem: Object.values(erros)[0] ?? "Confira os campos.", erros };
  }
  if (r.data.data < hojeISO()) return { ok: false, mensagem: "A data já passou.", erros: { data: "Escolha hoje ou uma data futura." } };
  try {
    const resumo = r.data.texto.replace(/\s+/g, " ").slice(0, 60);
    const nome = `${NOME_REDE[r.data.rede]} · ${r.data.destino} · ${dataCurta(r.data.data)}, ${NOME_TURNO[r.data.turno].toLowerCase()} — ${resumo}`;
    await aprovarPostMuse(r.data, socio, nome);
    revalidatePath("/posts");
    return { ok: true };
  } catch (e) {
    return falha(e, "Não foi possível aprovar o post.");
  }
}

export async function acaoDescartarSugestao(dados: unknown): Promise<Resposta> {
  const socio = await exigirSocio();
  const r = esquemaDescartar.safeParse(dados);
  if (!r.success) return { ok: false, mensagem: "Sugestão inválida." };
  try {
    await descartarSugestaoMuse(r.data.sugestao, r.data.titulo, socio);
    revalidatePath("/posts");
    return { ok: true };
  } catch (e) {
    return falha(e, "Não foi possível descartar a sugestão.");
  }
}

export async function acaoCancelarPost(dados: unknown): Promise<Resposta> {
  const socio = await exigirSocio();
  const r = z.object({ id: z.string().min(1).max(64), nome: z.string().min(1).max(300) }).safeParse(dados);
  if (!r.success) return { ok: false, mensagem: "Post inválido." };
  try {
    const ok = await cancelarPostMuse(r.data.id, socio, r.data.nome);
    revalidatePath("/posts");
    return ok ? { ok: true } : { ok: false, mensagem: "Este post já saiu da fila: a Muse publicou ou tentou publicar." };
  } catch (e) {
    return falha(e, "Não foi possível tirar o post da fila.");
  }
}
