"use server";
// Editais: buscar agora (roda o radar na hora) e mudar a situação de um edital.
import { revalidatePath } from "next/cache";
import { executarRadar, type ResultadoRadar } from "@/lib/editais/radar";
import { esquemaSituacaoEdital } from "@/lib/regras/radar-editais";
import { listarExecucoesRadar, mudarSituacaoEdital } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

/** Intervalo mínimo entre buscas manuais, para não sobrecarregar os sites dos órgãos. */
const MINUTOS_ENTRE_BUSCAS = 2;

export async function acaoBuscarAgora(): Promise<{ ok: true; resultado: ResultadoRadar[] } | { ok: false; mensagem: string }> {
  await exigirSocio();
  const ultimas = await listarExecucoesRadar();
  const recente = ultimas.some((e) => Date.now() - Date.parse(e.criadoEm) < MINUTOS_ENTRE_BUSCAS * 60_000);
  if (recente) return { ok: false, mensagem: `A busca acabou de rodar. Tente de novo em ${MINUTOS_ENTRE_BUSCAS} minutos.` };
  const resultado = await executarRadar();
  revalidatePath("/editais");
  return { ok: true, resultado };
}

export async function acaoMudarSituacao(entrada: unknown): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  const socio = await exigirSocio();
  const r = esquemaSituacaoEdital.safeParse(entrada);
  if (!r.success) return { ok: false, mensagem: "Situação inválida." };
  const feito = await mudarSituacaoEdital(r.data.id, r.data.situacao, socio);
  if (!feito) return { ok: false, mensagem: "Edital não encontrado." };
  revalidatePath("/editais");
  revalidatePath(`/editais/${r.data.id}`);
  revalidatePath("/");
  return { ok: true };
}
