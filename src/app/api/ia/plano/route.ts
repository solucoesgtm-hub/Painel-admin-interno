// Gera o relatório do lead e o plano de implementação do protótipo (sem código: a implementação vem depois).
// Três chamadas em paralelo (relatório e as duas partes do plano), com o mesmo texto de sistema, para caber no tempo da rota.
// Resposta em streaming: um JSON por linha (EventoGeracao), para a tela mostrar o andamento.
import { revalidatePath } from "next/cache";
import { gerarEstruturado, iaConfigurada } from "@/lib/ia/claude";
import { liberarIa } from "@/lib/ia/estado";
import { exemploRelatorioPlano } from "@/lib/ia/exemplo";
import { filtrarObservacoes } from "@/lib/regras/observacoes";
import { mensagemDoLead, PEDIDO_PLANO_PRODUTO, PEDIDO_PLANO_TECNICO, PEDIDO_RELATORIO, SISTEMA } from "@/lib/ia/prompts/relatorio-plano";
import { esquemaPedidoPlano, esquemaPlanoProduto, esquemaPlanoTecnico, esquemaRelatorio, type EventoGeracao } from "@/lib/regras/ia";
import { buscarDiagnosticoParaIa, buscarLead, registrarGeracaoIa } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

// Limite de tempo da rota na Vercel (Fluid Compute).
export const maxDuration = 300;

const erro = (mensagem: string, status: number) => Response.json({ mensagem }, { status });

export async function POST(req: Request) {
  const socio = await exigirSocio();
  // Só aceita pedidos vindos do próprio Hub (bloqueia envio forjado por outro site).
  const origem = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origem && host && (!URL.canParse(origem) || new URL(origem).host !== host)) return erro("Origem não permitida.", 403);
  const pedido = esquemaPedidoPlano.safeParse(await req.json().catch(() => null));
  if (!pedido.success) return erro("Pedido inválido.", 400);
  const p = pedido.data;

  const lead = await buscarLead(p.leadId);
  if (!lead) return erro("Lead não encontrado.", 404);

  const comIa = iaConfigurada();
  if (comIa) {
    // Confere teto do mês e créditos antes de começar (a geração não pode estourar no meio).
    const bloqueio = await liberarIa("diagnostico");
    if (bloqueio) return erro(bloqueio, 429);
  }

  const diag = await buscarDiagnosticoParaIa(p.leadId, p.diagnosticoId);
  if (!diag && comIa) return erro("Salve o diagnóstico da visita antes de gerar o relatório.", 400);

  const codificador = new TextEncoder();
  const corpo = new ReadableStream<Uint8Array>({
    async start(controle) {
      const enviar = (e: EventoGeracao) => controle.enqueue(codificador.encode(JSON.stringify(e) + "\n"));
      let ultimoAviso = 0;
      const escritos = [0, 0, 0];
      const aoProgresso = (i: 0 | 1 | 2) => (fase: "pensando" | "escrevendo", caracteres: number) => {
        escritos[i] = caracteres;
        const agora = Date.now();
        if (agora - ultimoAviso < 400) return;
        ultimoAviso = agora;
        const total = escritos.reduce((a, b) => a + b, 0);
        enviar({ tipo: "progresso", fase: total > 0 ? "escrevendo" : fase, caracteres: total });
      };
      try {
        const semTokens = { entrada: 0, saida: 0, cacheLeitura: 0, cacheEscrita: 0 };
        // Observações da visita filtradas por palavra-chave (regra fixa, entra no relatório com ou sem IA).
        const obs = filtrarObservacoes((diag?.respostas as { observacao?: string } | undefined)?.observacao);
        const comObs = <T extends object>(c: T) => (obs ? { ...c, observacoesVisita: obs } : c);
        const salvo = !comIa
          ? await registrarGeracaoIa(
              {
                leadId: lead.id,
                leadNome: lead.nome,
                diagnosticoId: diag?.id ?? null,
                conteudo: comObs(exemploRelatorioPlano({
                  nome: lead.nome,
                  segmento: lead.segmento,
                  pontuacao: diag?.pontuacao ?? lead.pontuacao ?? 0,
                  veredito: diag?.veredito ?? lead.veredito ?? "sem veredito",
                  respostas: diag?.respostas,
                })),
                modelo: "exemplo",
                tokens: semTokens,
                custoBRL: 0,
                exemplo: true,
              },
              socio,
            )
          : await (async () => {
              const dados = mensagemDoLead(lead, diag!);
              const [rel, pro, tec] = await Promise.all([
                gerarEstruturado({ finalidade: "diagnostico", sistema: SISTEMA, mensagens: [dados, PEDIDO_RELATORIO], esquema: esquemaRelatorio, aoProgresso: aoProgresso(0) }),
                gerarEstruturado({ finalidade: "diagnostico", sistema: SISTEMA, mensagens: [dados, PEDIDO_PLANO_PRODUTO], esquema: esquemaPlanoProduto, aoProgresso: aoProgresso(1) }),
                gerarEstruturado({ finalidade: "diagnostico", sistema: SISTEMA, mensagens: [dados, PEDIDO_PLANO_TECNICO], esquema: esquemaPlanoTecnico, aoProgresso: aoProgresso(2) }),
              ]);
              const conteudo = rel.dados && pro.dados && tec.dados ? comObs({ ...rel.dados, plano: { ...pro.dados.plano, ...tec.dados.plano } }) : null;
              const falha = rel.erro ?? pro.erro ?? tec.erro;
              const partes = [rel, pro, tec];
              const somaTokens = (c: keyof typeof rel.tokens) => partes.reduce((s, p) => s + p.tokens[c], 0);
              // Grava mesmo quando falha: as chamadas custam e entram no teto do mês.
              const s = await registrarGeracaoIa(
                {
                  leadId: lead.id,
                  leadNome: lead.nome,
                  diagnosticoId: diag!.id,
                  conteudo,
                  erro: falha,
                  modelo: rel.modelo,
                  tokens: { entrada: somaTokens("entrada"), saida: somaTokens("saida"), cacheLeitura: somaTokens("cacheLeitura"), cacheEscrita: somaTokens("cacheEscrita") },
                  custoBRL: Math.round(partes.reduce((s, p) => s + p.custoBRL, 0) * 100) / 100,
                },
                socio,
              );
              if (!s) throw new Error(falha ?? "A geração falhou.");
              return s;
            })();
        if (!salvo) throw new Error("A geração falhou.");
        revalidatePath(`/leads/${lead.id}`);
        enviar({ tipo: "fim", plano: salvo });
      } catch (e) {
        enviar({ tipo: "erro", mensagem: e instanceof Error ? e.message : "Não foi possível gerar agora. Tente de novo." });
      } finally {
        controle.close();
      }
    },
  });

  return new Response(corpo, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
