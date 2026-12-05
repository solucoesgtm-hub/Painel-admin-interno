import "server-only";
// Baixa o PDF oficial do edital para a análise. Só https com nome de domínio, até 20 MB e 100 páginas,
// e confere que o arquivo é mesmo um PDF (pelos primeiros bytes, não pelo tipo informado pelo site).
import { contarPaginasPdf, ehPdf, PDF_MAX_BYTES, PDF_MAX_PAGINAS, urlPdfValida } from "@/lib/regras/analise-edital";

export async function baixarPdf(url: string): Promise<{ base64: string; paginas: number }> {
  if (!urlPdfValida(url)) throw new Error("O link do PDF precisa começar com https:// e apontar para o site do órgão.");
  let atual = url;
  let r: Response | null = null;
  // Segue até 3 redirecionamentos, conferindo cada destino.
  for (let i = 0; i < 4; i++) {
    r = await fetch(atual, {
      headers: { "user-agent": "Mozilla/5.0 (compatible; GTMHub/1.0; analise de edital)", accept: "application/pdf,*/*" },
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
    const destino = r.headers.get("location");
    if (r.status >= 300 && r.status < 400 && destino) {
      atual = new URL(destino, atual).toString();
      if (!urlPdfValida(atual)) throw new Error("O link do PDF redireciona para um endereço não permitido.");
      continue;
    }
    break;
  }
  if (!r || !r.ok) throw new Error(`O site do edital respondeu ${r?.status ?? "sem resposta"} ao baixar o PDF.`);
  const tamanho = Number(r.headers.get("content-length") ?? 0);
  if (tamanho > PDF_MAX_BYTES) throw new Error("O PDF passa de 20 MB. Use o link do edital principal, sem os anexos.");
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length > PDF_MAX_BYTES) throw new Error("O PDF passa de 20 MB. Use o link do edital principal, sem os anexos.");
  if (!ehPdf(bytes)) throw new Error("O link não leva a um arquivo PDF. Abra a página do edital e copie o link do PDF.");
  const paginas = contarPaginasPdf(bytes);
  if (paginas > PDF_MAX_PAGINAS) throw new Error(`O PDF tem cerca de ${paginas} páginas; o limite da análise é ${PDF_MAX_PAGINAS}.`);
  return { base64: Buffer.from(bytes).toString("base64"), paginas };
}
