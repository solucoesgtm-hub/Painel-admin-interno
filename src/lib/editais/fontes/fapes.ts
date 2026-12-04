// FAPES (Espírito Santo): lê as páginas oficiais de editais abertos. Cada edital aparece como um bloco
// sanfonado com o título e a lista de arquivos (edital, alterações, anexos), com descrição.
// A FAPES não publica o prazo na lista: ele sai do texto quando aparece, senão fica para a análise do edital.
import { lerPrazo, lerValor, semAcento, textoLimpo, type EditalEncontrado, type TipoEdital } from "@/lib/regras/radar-editais";

const BASE = "https://fapes.es.gov.br";
/** Páginas de editais abertos lidas pelo radar (inovação e pesquisa; extensão e bolsas não interessam à GTM). */
export const PAGINAS_FAPES = [`${BASE}/inovacao`, `${BASE}/editais-abertos-pesquisa-4`];

type Arquivo = { titulo: string; descricao: string; href: string };

function arquivosDoBloco(bloco: string): Arquivo[] {
  const saida: Arquivo[] = [];
  const re = /<a class="link-conteudo-arquivos" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)<\/td>/g;
  for (const m of bloco.matchAll(re)) {
    const descricao = m[3]!.match(/descricao-conteudo-arquivos[^>]*>([\s\S]*?)<\/span>/)?.[1] ?? "";
    saida.push({ href: m[1]!, titulo: textoLimpo(m[2]!), descricao: textoLimpo(descricao) });
  }
  return saida;
}

/** Número do edital ("28/2026") para a chave; sem número, o título normalizado. */
function chaveFapes(titulo: string): string {
  const n = titulo.match(/N\s*[º°o.]*\s*(\d{1,3})\s*\/\s*(\d{4})/i);
  return n ? `${Number(n[1])}/${n[2]}` : semAcento(titulo).replace(/[^a-z0-9]+/g, "-").slice(0, 120);
}

function tipoFapes(texto: string): TipoEdital {
  const t = semAcento(texto);
  if (/acelera|investimento|aporte/.test(t)) return "investimento";
  if (/premio/.test(t)) return "premio";
  return "subvencao";
}

const absoluto = (href: string) => (href.startsWith("http") ? href : `${BASE}${href.startsWith("/") ? "" : "/"}${href}`);

/** Converte uma página de editais abertos da FAPES na lista de editais. */
export function lerPaginaFapes(html: string, pagina: string): EditalEncontrado[] {
  const inicio = html.indexOf("galeria-lista-arquivos-wrapper");
  if (inicio < 0) return [];
  const blocos = html.slice(inicio).split('<div class="accordion-item">').slice(1);
  const saida: EditalEncontrado[] = [];
  for (const bloco of blocos) {
    const titulo = textoLimpo(bloco.match(/<button[^>]*accordion-button[^>]*>([\s\S]*?)<\/button>/)?.[1] ?? "");
    if (!titulo || !/edital|chamada|programa/i.test(titulo)) continue;
    const arquivos = arquivosDoBloco(bloco);
    // O edital principal: o arquivo cujo título é o do edital sem "anexo"; senão o primeiro PDF.
    const principal =
      arquivos.find((a) => /\.pdf/i.test(a.href) && !/anexo|resultado|formul/i.test(a.titulo) && !/altera/i.test(a.titulo)) ??
      arquivos.find((a) => /\.pdf/i.test(a.href) && !/anexo/i.test(a.titulo)) ??
      arquivos[0];
    const descricao = arquivos.find((a) => a.descricao && !/anexo/i.test(a.titulo))?.descricao ?? "";
    const texto = `${titulo}. ${descricao}`;
    const valor = lerValor(descricao);
    saida.push({
      fonte: "fapes",
      chaveFonte: chaveFapes(titulo),
      orgao: "FAPES",
      titulo,
      resumo: descricao,
      link: pagina,
      pdfUrl: principal ? absoluto(principal.href) : null,
      tipo: tipoFapes(texto),
      publico: [],
      uf: "ES",
      tema: /inovacao/.test(pagina) ? "Inovação" : "Pesquisa",
      prazo: lerPrazo(descricao),
      valor: valor?.valor ?? null,
      valorRotulo: valor?.rotulo ?? null,
    });
  }
  return saida;
}

export async function buscarFapes(fetcher: typeof fetch = fetch): Promise<EditalEncontrado[]> {
  const listas = await Promise.all(
    PAGINAS_FAPES.map(async (pagina) => {
      const r = await fetcher(pagina, { headers: { "user-agent": "GTMHub/1.0 (radar de editais)" }, signal: AbortSignal.timeout(25_000), cache: "no-store" });
      if (!r.ok) throw new Error(`FAPES respondeu ${r.status} em ${pagina}.`);
      const html = await r.text();
      const editais = lerPaginaFapes(html, pagina);
      if (editais.length === 0 && !html.includes("galeria-lista-arquivos-wrapper")) throw new Error(`A página ${pagina} mudou de formato.`);
      return editais;
    }),
  );
  // O mesmo edital pode aparecer em duas páginas: fica o primeiro.
  const vistos = new Set<string>();
  return listas.flat().filter((e) => (vistos.has(e.chaveFonte) ? false : (vistos.add(e.chaveFonte), true)));
}
