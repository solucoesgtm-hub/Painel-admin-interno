"use server";
// Editais: buscar agora (roda o radar na hora), mudar a situação de um edital e levar os prazos para a Agenda.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { enviarAlertasDoRadar } from "@/lib/editais/alertas";
import { executarRadar, FONTES_RAPIDAS, type ResultadoRadar } from "@/lib/editais/radar";
import { chaveData, datasParaAgenda, esquemaPedidoAgenda } from "@/lib/regras/analise-edital";
import { esquemaResultado, podeMudar, RESULTADO_VAZIO } from "@/lib/regras/acompanhamento-edital";
import { esquemaSituacaoEdital } from "@/lib/regras/radar-editais";
import { buscarEditalRadar, criarEvento, listarContratos, salvarResultadoEdital, listarExecucoesRadar, listarSocios, marcarAgendaEdital, mudarSituacaoEdital } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

/** Intervalo mínimo entre buscas manuais, para não sobrecarregar os sites dos órgãos. */
const MINUTOS_ENTRE_BUSCAS = 2;

export async function acaoBuscarAgora(): Promise<{ ok: true; resultado: ResultadoRadar[] } | { ok: false; mensagem: string }> {
  await exigirSocio();
  const ultimas = await listarExecucoesRadar();
  const recente = ultimas.some((e) => Date.now() - Date.parse(e.criadoEm) < MINUTOS_ENTRE_BUSCAS * 60_000);
  if (recente) return { ok: false, mensagem: `A busca acabou de rodar. Tente de novo em ${MINUTOS_ENTRE_BUSCAS} minutos.` };
  // O PNCP leva minutos para responder: fica só na rotina diária das 6h.
  const resultado = await executarRadar(FONTES_RAPIDAS);
  await enviarAlertasDoRadar(resultado, { lembretes: false }).catch(() => null);
  revalidatePath("/editais");
  return { ok: true, resultado: resultado.map((r) => ({ ...r, novasChaves: [] })) };
}

export async function acaoMudarSituacao(entrada: unknown): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  const socio = await exigirSocio();
  const r = esquemaSituacaoEdital.safeParse(entrada);
  if (!r.success) return { ok: false, mensagem: "Situação inválida." };
  const atual = await buscarEditalRadar(r.data.id);
  if (!atual) return { ok: false, mensagem: "Edital não encontrado." };
  if (!podeMudar(atual.situacao, r.data.situacao)) return { ok: false, mensagem: "Essa mudança não segue o caminho do edital. Atualize a página." };
  const feito = await mudarSituacaoEdital(r.data.id, r.data.situacao, socio);
  if (!feito) return { ok: false, mensagem: "Edital não encontrado." };
  revalidatePath("/editais");
  revalidatePath(`/editais/${r.data.id}`);
  revalidatePath("/");
  return { ok: true };
}

/**
 * Cria na Agenda um evento para cada data escolhida (prazo e etapas do cronograma), às 9h, com o link da ficha.
 * O servidor refaz a lista de datas e só aceita as que existem nela.
 */
export async function acaoPorNaAgenda(entrada: unknown): Promise<{ ok: true; criados: number } | { ok: false; mensagem: string }> {
  const socio = await exigirSocio();
  const r = esquemaPedidoAgenda.safeParse(entrada);
  if (!r.success) return { ok: false, mensagem: r.error.issues[0]?.message ?? "Pedido inválido." };
  const [edital, socios] = await Promise.all([buscarEditalRadar(r.data.id), listarSocios()]);
  if (!edital) return { ok: false, mensagem: "Edital não encontrado." };
  if (!socios.some((s) => s.id === r.data.socioId)) return { ok: false, mensagem: "Responsável inválido." };
  const escolhidas = new Set(r.data.datas);
  const datas = datasParaAgenda(edital, edital.analise?.conteudo ?? null).filter((d) => escolhidas.has(chaveData(d)));
  if (!datas.length) return { ok: false, mensagem: "Essas datas já passaram. Atualize a página." };
  let criados = 0;
  try {
    for (const d of datas) {
      await criarEvento(
        {
          titulo: d.titulo.slice(0, 120),
          data: d.data,
          inicio: "09:00",
          fim: "09:30",
          socioId: r.data.socioId,
          tipo: "edital",
          descricao: `Edital: ${edital.titulo}
Ficha no GTM Hub: /editais/${edital.id}
Página oficial: ${edital.link}`.slice(0, 1000),
        },
        socio,
      );
      criados++;
    }
  } catch (e) {
    if (criados) await marcarAgendaEdital(edital.id, criados, socio).catch(() => {});
    return { ok: false, mensagem: `${criados ? `${criados} de ${datas.length} datas foram para a Agenda. ` : ""}${e instanceof Error ? e.message : "Não foi possível criar os eventos."}` };
  }
  await marcarAgendaEdital(edital.id, criados, socio);
  revalidatePath(`/editais/${edital.id}`);
  revalidatePath("/agenda");
  return { ok: true, criados };
}

/** Registra o resultado do edital depois da inscrição (valores, nota, motivo, datas da fase seguinte). */
export async function acaoSalvarResultado(entrada: unknown): Promise<{ ok: true } | { ok: false; mensagem: string; erros: Record<string, string> }> {
  const socio = await exigirSocio();
  const r = esquemaResultado.safeParse(entrada);
  if (!r.success) {
    const erros: Record<string, string> = {};
    for (const i of r.error.issues) erros[String(i.path[0])] ??= i.message;
    return { ok: false, mensagem: "Confira os campos destacados.", erros };
  }
  const e = await buscarEditalRadar(r.data.id);
  if (!e) return { ok: false, mensagem: "Edital não encontrado.", erros: {} };
  const { id, ...dados } = r.data;
  const feito = await salvarResultadoEdital(id, { ...RESULTADO_VAZIO, ...e.resultado, ...dados }, socio);
  if (!feito) return { ok: false, mensagem: "Não foi possível salvar o resultado.", erros: {} };
  revalidatePath("/editais");
  revalidatePath(`/editais/${id}`);
  return { ok: true };
}

/** Liga o contrato criado em Nossa empresa ao edital ganho. */
export async function acaoVincularContrato(entrada: unknown): Promise<{ ok: true } | { ok: false; mensagem: string }> {
  const socio = await exigirSocio();
  const r = z.object({ id: z.string().min(1).max(64), contratoId: z.string().min(1).max(64) }).safeParse(entrada);
  if (!r.success) return { ok: false, mensagem: "Pedido inválido." };
  const [e, contratos] = await Promise.all([buscarEditalRadar(r.data.id), listarContratos()]);
  if (!e) return { ok: false, mensagem: "Edital não encontrado." };
  const contrato = contratos.find((c) => c.id === r.data.contratoId);
  if (!contrato) return { ok: false, mensagem: "Contrato não encontrado." };
  await salvarResultadoEdital(e.id, { ...RESULTADO_VAZIO, ...e.resultado, contratoId: contrato.id }, socio, `Contrato criado (${contrato.cliente})`);
  revalidatePath(`/editais/${e.id}`);
  return { ok: true };
}
