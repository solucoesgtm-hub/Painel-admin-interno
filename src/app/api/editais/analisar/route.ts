// Análise completa de um edital, pedida por um sócio no botão Analisar da ficha.
// Baixa o PDF oficial, manda para a IA (finalidade "edital", dentro do teto do mês e dos créditos)
// e grava o resultado no edital. Sem a chave da IA, grava um exemplo montado da lista oficial, sem custo.
// Resposta em streaming: um JSON por linha (EventoAnalise), para a tela mostrar o andamento.
import { revalidatePath } from "next/cache";
import { pdfDoPncp } from "@/lib/editais/fontes/pncp";
import { baixarPdf } from "@/lib/editais/pdf";
import { gerarEstruturado, iaConfigurada } from "@/lib/ia/claude";
import { liberarIa } from "@/lib/ia/estado";
import { exemploAnaliseEdital } from "@/lib/ia/exemplo-edital";
import { mensagemDoEdital, SISTEMA_EDITAL } from "@/lib/ia/prompts/edital";
import { esquemaAnaliseEdital, esquemaPedidoAnalise, type AnaliseSalva, type EventoAnalise } from "@/lib/regras/analise-edital";
import { perfilDaEmpresa } from "@/lib/regras/radar-editais";
import { buscarEditalRadar, buscarEmpresa, registrarUsoIa, salvarAnaliseEdital } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";

export const maxDuration = 300;

const erro = (mensagem: string, status: number) => Response.json({ mensagem }, { status });

export async function POST(req: Request) {
  const socio = await exigirSocio();
  // Só aceita pedidos vindos do próprio Hub.
  const origem = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origem && host && (!URL.canParse(origem) || new URL(origem).host !== host)) return erro("Origem não permitida.", 403);
  const pedido = esquemaPedidoAnalise.safeParse(await req.json().catch(() => null));
  if (!pedido.success) return erro("Pedido inválido.", 400);

  const edital = await buscarEditalRadar(pedido.data.id);
  if (!edital) return erro("Edital não encontrado.", 404);
  let pdfUrl = pedido.data.pdfUrl?.trim() || edital.pdfUrl;

  const comIa = iaConfigurada();
  if (comIa) {
    // Licitação do PNCP: o PDF do edital está na lista de arquivos da contratação.
    if (!pdfUrl && edital.fonte === "pncp") pdfUrl = await pdfDoPncp(edital.link).catch(() => null);
    if (!pdfUrl) return erro("A lista oficial não trouxe o PDF. Cole o link do PDF do edital para analisar.", 400);
    const bloqueio = await liberarIa("edital");
    if (bloqueio) return erro(bloqueio, 429);
  }

  const codificador = new TextEncoder();
  const corpo = new ReadableStream<Uint8Array>({
    async start(controle) {
      const enviar = (e: EventoAnalise) => controle.enqueue(codificador.encode(JSON.stringify(e) + "\n"));
      let ultimo = 0;
      try {
        const salvar = (a: Omit<AnaliseSalva, "autor" | "criadoEm">) =>
          salvarAnaliseEdital(edital.id, { ...a, autor: socio.nome, criadoEm: new Date().toISOString() }, socio);

        if (!comIa) {
          await salvar({ conteudo: exemploAnaliseEdital(edital), modelo: "exemplo", exemplo: true, custoBRL: 0, pdfUrl: pdfUrl ?? null });
        } else {
          enviar({ tipo: "progresso", fase: "baixando", caracteres: 0 });
          const pdf = await baixarPdf(pdfUrl!);
          const empresa = await buscarEmpresa();
          const g = await gerarEstruturado({
            finalidade: "edital",
            sistema: SISTEMA_EDITAL,
            documentos: [{ base64: pdf.base64, titulo: edital.titulo.slice(0, 200) }],
            mensagens: [mensagemDoEdital(edital, empresa, perfilDaEmpresa(empresa))],
            esquema: esquemaAnaliseEdital,
            maxTokens: 16000,
            aoProgresso: (fase, caracteres) => {
              const agora = Date.now();
              if (agora - ultimo < 400) return;
              ultimo = agora;
              enviar({ tipo: "progresso", fase, caracteres });
            },
          });
          // O custo entra no teto do mês mesmo quando a análise falha.
          await registrarUsoIa({ finalidade: `Análise de edital — ${edital.titulo.slice(0, 80)}`, modelo: g.modelo, custoBRL: g.custoBRL, erro: g.erro }).catch(() => {});
          if (!g.dados) throw new Error(g.erro ?? "A análise falhou. Tente de novo.");
          await salvar({ conteudo: g.dados, modelo: g.modelo, exemplo: false, custoBRL: g.custoBRL, pdfUrl: pdfUrl! });
        }
        revalidatePath(`/editais/${edital.id}`);
        enviar({ tipo: "fim" });
      } catch (e) {
        enviar({ tipo: "erro", mensagem: e instanceof Error ? e.message : "Não foi possível analisar agora. Tente de novo." });
      } finally {
        controle.close();
      }
    },
  });

  return new Response(corpo, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
