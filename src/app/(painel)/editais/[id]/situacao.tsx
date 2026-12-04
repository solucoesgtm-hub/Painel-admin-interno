"use client";
// Decisão dos sócios sobre o edital: acompanhar, inscrever, marcar como enviado ou descartar.
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Eye, Flag, RotateCcw, Send, Trash2, type LucideIcon } from "lucide-react";
import { Botao } from "@/components/ui/base";
import { useAviso } from "@/components/ui/toast";
import { NOME_SITUACAO_EDITAL, type SituacaoEdital } from "@/lib/regras/radar-editais";
import { acaoMudarSituacao } from "../acoes";

const OPCOES: { situacao: SituacaoEdital; rotulo: string; icone: LucideIcon; variante: "primario" | "secundario" | "fantasma" }[] = [
  { situacao: "inscrever", rotulo: "Vamos nos inscrever", icone: Flag, variante: "primario" },
  { situacao: "acompanhando", rotulo: "Acompanhar", icone: Eye, variante: "secundario" },
  { situacao: "enviado", rotulo: "Inscrição enviada", icone: Send, variante: "secundario" },
  { situacao: "descartado", rotulo: "Descartar", icone: Trash2, variante: "fantasma" },
];

export function BotoesSituacao({ id, atual }: { id: string; atual: SituacaoEdital }) {
  const avisar = useAviso();
  const router = useRouter();
  const [salvando, iniciar] = useTransition();
  const mudar = (situacao: SituacaoEdital) =>
    iniciar(async () => {
      const r = await acaoMudarSituacao({ id, situacao });
      if (!r.ok) return avisar({ tom: "risco", texto: r.mensagem });
      avisar({ tom: "ok", texto: situacao === "nova" ? "Decisão desfeita" : `Marcado como “${NOME_SITUACAO_EDITAL[situacao]}”` });
      router.refresh();
    });

  // Fluxo: nova/acompanhando → inscrever → enviado. Descartado pode voltar.
  const visiveis = atual === "descartado" ? [] : OPCOES.filter((o) => o.situacao !== atual && !(atual === "enviado" && o.situacao !== "descartado"));
  return (
    <div className="flex flex-wrap gap-2">
      {visiveis.map((o) => (
        <Botao key={o.situacao} variante={o.variante} icone={o.icone} disabled={salvando} onClick={() => mudar(o.situacao)}>
          {o.rotulo}
        </Botao>
      ))}
      {atual !== "nova" && (
        <Botao variante="fantasma" icone={RotateCcw} disabled={salvando} onClick={() => mudar("nova")}>
          Desfazer decisão
        </Botao>
      )}
    </div>
  );
}
