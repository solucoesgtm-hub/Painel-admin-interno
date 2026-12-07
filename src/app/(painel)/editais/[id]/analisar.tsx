"use client";
// Botão Analisar: pede a análise completa do edital e mostra o andamento (baixando o PDF, lendo, escrevendo).
// Quando a lista oficial não trouxe o PDF, o sócio cola o link do edital.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { Botao, Campo, Entrada, cn } from "@/components/ui/base";
import { useAviso } from "@/components/ui/toast";
import type { EventoAnalise } from "@/lib/regras/analise-edital";

const FASE: Record<Extract<EventoAnalise, { tipo: "progresso" }>["fase"], string> = {
  baixando: "Baixando o PDF do edital…",
  pensando: "Lendo o edital…",
  escrevendo: "Escrevendo a análise…",
};

export function BotaoAnalisar({
  id,
  temPdf,
  comIa,
  jaAnalisado,
}: {
  id: string;
  temPdf: boolean;
  /** false: a IA não está ligada e o botão monta um exemplo sem custo. */
  comIa: boolean;
  jaAnalisado: boolean;
}) {
  const avisar = useAviso();
  const router = useRouter();
  const [link, setLink] = useState("");
  const [andamento, setAndamento] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Se o PDF encontrado não servir (ZIP, DOCX, link quebrado), o erro abre o campo para colar outro link.
  const [outroLink, setOutroLink] = useState(false);
  const precisaLink = comIa && !temPdf;
  const mostrarLink = precisaLink || (comIa && outroLink);

  async function analisar() {
    setErro(null);
    setAndamento("Começando…");
    try {
      const r = await fetch("/api/editais/analisar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, pdfUrl: link.trim() || undefined }),
      });
      if (!r.ok || !r.body) {
        const j = (await r.json().catch(() => null)) as { mensagem?: string } | null;
        throw new Error(j?.mensagem ?? "Não foi possível analisar agora.");
      }
      const leitor = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let resto = "";
      let fim = false;
      for (;;) {
        const { value, done } = await leitor.read();
        if (done) break;
        resto += value;
        const linhas = resto.split("\n");
        resto = linhas.pop() ?? "";
        for (const l of linhas) {
          if (!l.trim()) continue;
          const ev = JSON.parse(l) as EventoAnalise;
          if (ev.tipo === "progresso") setAndamento(ev.fase === "escrevendo" && ev.caracteres ? `${FASE.escrevendo} (${ev.caracteres.toLocaleString("pt-BR")} caracteres)` : FASE[ev.fase]);
          else if (ev.tipo === "erro") throw new Error(ev.mensagem);
          else fim = true;
        }
      }
      if (!fim) throw new Error("A análise foi interrompida. Tente de novo.");
      avisar({ tom: "ok", texto: comIa ? "Análise pronta" : "Exemplo de análise pronto" });
      router.refresh();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível analisar agora.");
      setOutroLink(true);
    } finally {
      setAndamento(null);
    }
  }

  return (
    <div className="space-y-3">
      {mostrarLink && (
        <Campo id="pdf-edital" rotulo="Link do PDF do edital" ajuda={precisaLink ? "A lista oficial não trouxe o PDF. Abra a página do órgão e copie o link do edital (https://…)." : "Se o PDF oficial não abriu, cole o link de outro PDF do edital (opcional)."}>
          <Entrada id="pdf-edital" type="url" inputMode="url" placeholder="https://…/edital.pdf" value={link} onChange={(e) => setLink(e.target.value)} disabled={!!andamento} />
        </Campo>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Botao
          icone={jaAnalisado ? RefreshCw : Sparkles}
          variante={jaAnalisado ? "secundario" : "primario"}
          disabled={!!andamento || (precisaLink && !link.trim())}
          onClick={analisar}
          // No celular estreito, o botão ocupa a largura toda em vez de vazar pela direita.
          className={cn("max-sm:w-full", andamento && "[&_svg]:animate-spin")}
        >
          {andamento ? "Analisando…" : jaAnalisado ? "Analisar de novo" : comIa ? "Analisar com IA" : "Montar exemplo de análise"}
        </Botao>
        <p role="status" aria-live="polite" className="text-sm text-tinta-3">
          {andamento ?? (comIa ? "Leva de 1 a 3 minutos e entra no teto mensal de IA." : "A IA não está ligada: o exemplo é montado da lista oficial, sem custo.")}
        </p>
      </div>
      {erro && (
        <p role="alert" className="text-sm text-risco">
          {erro}
        </p>
      )}
    </div>
  );
}
