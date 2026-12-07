// BNDES: lê a página oficial de "Chamadas públicas para contratação de inovação" (CPSI, Lei Complementar 182/2021).
// São desafios em que o BNDES contrata startups e pequenas empresas para testar ou desenvolver uma solução.
// Só a seção "Chamadas em andamento" entra. As chamadas de seleção de fundos (para gestores, não empresas) ficam de fora.
import { lerValor, semAcento, textoLimpo, type EditalEncontrado } from "@/lib/regras/radar-editais";

export const PAGINA_BNDES = "https://www.bndes.gov.br/wps/portal/site/home/transparencia/licitacoes-contratos/licitacoes/chamadas-publicas-inovacao2";

/** O BNDES às vezes publica links embrulhados pelo filtro de e-mail (safelinks): devolve o endereço real. */
export function desembrulharLink(href: string): string {
  const h = href.replace(/&amp;/g, "&");
  try {
    const u = new URL(h);
    if (/safelinks\.protection\.outlook\.com$/.test(u.hostname)) return u.searchParams.get("url") ?? h;
  } catch {
    return h;
  }
  return h;
}

/** "CPSI Nº 001/2026" → "cpsi-1/2026"; sem número, o título normalizado. */
function chaveBndes(titulo: string): string {
  const n = titulo.match(/CPSI\s*N\s*[º°o.]*\s*(\d{1,4})\s*\/\s*(\d{4})/i);
  return n ? `cpsi-${Number(n[1])}/${n[2]}` : semAcento(titulo).replace(/[^a-z0-9]+/g, "-").slice(0, 120);
}

/** Converte a página de chamadas de inovação nos desafios em andamento. */
export function lerPaginaBndes(html: string): EditalEncontrado[] {
  const inicio = html.search(/Chamadas em andamento/i);
  if (inicio < 0) return [];
  const resto = html.slice(inicio);
  const fim = resto.search(/Chamadas j[áa] realizadas|Chamadas encerradas/i);
  const secao = fim > 0 ? resto.slice(0, fim) : resto;
  const saida: EditalEncontrado[] = [];
  for (const parte of secao.split(/<h4[^>]*>/i).slice(1)) {
    const titulo = textoLimpo(parte.slice(0, parte.search(/<\/h4>/i)));
    if (!titulo) continue;
    const paragrafos = [...parte.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => m[1]!);
    const resumo = textoLimpo(paragrafos.find((p) => !/<a\s/i.test(p)) ?? "").slice(0, 1500);
    const href = parte.match(/<a[^>]*href="([^"]+)"/i)?.[1];
    const link = href ? desembrulharLink(href) : PAGINA_BNDES;
    const valor = lerValor(resumo.replace(/investimento total de at[ée]/i, "orçamento total de"));
    saida.push({
      fonte: "bndes",
      chaveFonte: chaveBndes(titulo),
      orgao: "BNDES",
      titulo,
      resumo,
      link,
      pdfUrl: /\.pdf(\?|$)/i.test(link) ? link : null,
      tipo: "contratacao",
      publico: ["startup", "empresa"],
      uf: "BR",
      tema: "Contratação de solução inovadora (CPSI)",
      prazo: null,
      valor: valor?.valor ?? null,
      valorRotulo: valor?.rotulo ?? null,
    });
  }
  return saida;
}

/** Esperas antes da 2ª e da 3ª tentativa. O portal do BNDES às vezes derruba a conexão cedo (rotina das 6h). */
export const ESPERAS_BNDES_MS = [10_000, 30_000];

const pausa = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

export async function buscarBndes(fetcher: typeof fetch = fetch, esperar: (ms: number) => Promise<void> = pausa): Promise<EditalEncontrado[]> {
  let r: Response | null = null;
  for (let tentativa = 0; ; tentativa++) {
    try {
      r = await fetcher(PAGINA_BNDES, {
        headers: { "user-agent": "Mozilla/5.0 (compatible; GTMHub/1.0; radar de editais)" },
        signal: AbortSignal.timeout(25_000),
        cache: "no-store",
      });
      // Erro do servidor (5xx) costuma ser passageiro: tenta de novo. Os outros vão direto para a falha.
      if (r.status < 500 || tentativa >= ESPERAS_BNDES_MS.length) break;
    } catch (e) {
      // Conexão caída ou tempo esgotado: tenta de novo; na última vez, a falha sobe com a causa.
      if (tentativa >= ESPERAS_BNDES_MS.length) throw e;
    }
    await esperar(ESPERAS_BNDES_MS[tentativa]!);
  }
  if (!r.ok) throw new Error(`BNDES respondeu ${r.status}.`);
  const html = await r.text();
  if (!/Chamadas em andamento/i.test(html)) throw new Error("A página de chamadas de inovação do BNDES mudou de formato.");
  return lerPaginaBndes(html);
}
