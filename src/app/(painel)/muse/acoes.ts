"use server";
// Relatórios da Muse: marcar um envio (data + turno) como lido.
import { revalidatePath } from "next/cache";
import { data as formatarData } from "@/lib/formato";
import { esquemaEdicao, NOME_TURNO } from "@/lib/regras/muse";
import { marcarRelatoriosMuseLidos } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

type Resposta = { ok: true } | { ok: false; mensagem: string };

export async function acaoMarcarMuseLido(dados: unknown): Promise<Resposta> {
  const socio = await exigirSocio();
  const r = esquemaEdicao.safeParse(dados);
  if (!r.success) return { ok: false, mensagem: "Envio inválido." };
  try {
    const descricao = `Relatórios da Muse de ${formatarData(r.data.data)}, ${NOME_TURNO[r.data.turno].toLowerCase()}, marcados como lidos`;
    await marcarRelatoriosMuseLidos(r.data.data, r.data.turno, socio, descricao);
    revalidatePath("/muse");
    return { ok: true };
  } catch (e) {
    return { ok: false, mensagem: e instanceof Error ? e.message : "Não foi possível marcar como lido." };
  }
}
