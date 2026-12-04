// CNPq: lê a página oficial "Abertas para Submissão" (gov.br). Cada chamada é um bloco com título, link,
// um parágrafo de apresentação, os arquivos (a chamada em PDF e anexos) e a linha "Inscrições: dd/mm/aaaa a dd/mm/aaaa".
// A maioria das chamadas do CNPq é para ICTs e pesquisadores: o encaixe deixa isso claro.
import { lerPrazo, lerValor, semAcento, textoLimpo, type EditalEncontrado, type PublicoEdital, type TipoEdital } from "@/lib/regras/radar-editais";

export const PAGINA_CNPQ = "https://www.gov.br/cnpq/pt-br/chamadas/abertas-para-submissao";

/** Fim das inscrições ("Inscrições: 26/10/2026 a 08/12/2026") às 23:59 de Brasília. */
function prazoCnpq(texto: string): string | null {
  const m = semAcento(texto).match(/inscricoes:?\s*(?:de\s*)?\d{2}\/\d{2}\/\d{4}\s*(?:a|ate)\s*(\d{2})\/(\d{2})\/(\d{4})/);
  if (!m) return lerPrazo(texto);
  const iso = `${m[3]}-${m[2]}-${m[1]}T23:59:00-03:00`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

/** Público a partir da apresentação da chamada (o CNPq não publica o público em campo próprio). */
function publicoCnpq(texto: string): PublicoEdital[] {
  const t = ` ${semAcento(texto)} `;
  const p = new Set<PublicoEdital>();
  if (/\b(icts?|ies|instituic(ao|oes) (cientific|de ensino|de pesquisa)|universidades?)\b/.test(t)) p.add("ict");
  if (/\b(pesquisador(es|as?)?|bolsas? de produtividade|mestrado|doutorado|cientistas?)\b/.test(t)) p.add("pesquisador");
  if (/\bstartups?\b/.test(t)) p.add("startup");
  if (/\b(microempresas?|micro e pequenas empresas)\b/.test(t)) p.add("micro");
  if (/\bempresas?\b/.test(t)) p.add("empresa");
  return [...p];
}

function tipoCnpq(texto: string): TipoEdital {
  const t = semAcento(texto);
  if (/\bpremio\b/.test(t)) return "premio";
  return "subvencao";
}

/** Número da chamada ("nº 31/2026") para a chave; sem número, o fim do link. */
function chaveCnpq(titulo: string, link: string): string {
  const n = titulo.match(/N\s*[º°o.]*\s*(\d{1,3})\s*\/\s*(\d{4})/i);
  return n ? `${Number(n[1])}/${n[2]}` : link.split("/").filter(Boolean).pop()!.slice(0, 120);
}

/** Converte a página "Abertas para Submissão" na lista de chamadas. */
export function lerPaginaCnpq(html: string, agora = new Date()): EditalEncontrado[] {
  const blocos = html.split(/<div class="item visualIEFloatFix">/).slice(1);
  const saida: EditalEncontrado[] = [];
  for (const bloco of blocos) {
    const cab = bloco.match(/class="summary url" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!cab) continue;
    const link = cab[1]!;
    const titulo = textoLimpo(cab[2]!);
    if (!titulo) continue;
    const corpo = bloco.slice(Math.max(0, bloco.indexOf("parent-fieldname-text")));
    const texto = textoLimpo(corpo.replace(/<script[\s\S]*?<\/script>/g, " "));
    const resumo = textoLimpo(corpo.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "").slice(0, 1500);
    const prazo = prazoCnpq(texto);
    if (prazo && Date.parse(prazo) < agora.getTime() - 86_400_000) continue;
    const pdf =
      corpo.match(/<a[^>]*href="([^"]+\.pdf)"[^>]*>\s*Chamada\s*<\/a>/i)?.[1] ?? corpo.match(/<a[^>]*href="([^"]+\.pdf)"/i)?.[1] ?? null;
    const valor = lerValor(resumo);
    saida.push({
      fonte: "cnpq",
      chaveFonte: chaveCnpq(titulo, link),
      orgao: "CNPq",
      titulo,
      resumo,
      link,
      pdfUrl: pdf,
      tipo: tipoCnpq(`${titulo} ${resumo}`),
      publico: publicoCnpq(`${titulo} ${resumo}`),
      uf: "BR",
      tema: "Pesquisa e inovação",
      prazo,
      valor: valor?.valor ?? null,
      valorRotulo: valor?.rotulo ?? null,
    });
  }
  return saida;
}

export async function buscarCnpq(fetcher: typeof fetch = fetch): Promise<EditalEncontrado[]> {
  const r = await fetcher(PAGINA_CNPQ, { headers: { "user-agent": "GTMHub/1.0 (radar de editais)" }, signal: AbortSignal.timeout(25_000), cache: "no-store" });
  if (!r.ok) throw new Error(`CNPq respondeu ${r.status}.`);
  const html = await r.text();
  const editais = lerPaginaCnpq(html);
  if (editais.length === 0 && !html.includes("content-core")) throw new Error("A página de chamadas do CNPq mudou de formato.");
  return editais;
}
