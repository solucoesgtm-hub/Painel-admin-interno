"use client";
// Situação do edital: antes do envio (acompanhar, inscrever, descartar) e depois dele
// (em avaliação, aprovado, não aprovado, contratado). Os botões seguem o caminho; "Voltar" desfaz um passo.
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { RotateCcw } from "lucide-react";
import { Botao } from "@/components/ui/base";
import { useAviso } from "@/components/ui/toast";
import { ANTERIOR, PROXIMAS } from "@/lib/regras/acompanhamento-edital";
import { NOME_SITUACAO_EDITAL, type SituacaoEdital } from "@/lib/regras/radar-editais";
import { acaoMudarSituacao } from "../acoes";
import { ICONE_SITUACAO } from "../comum";

const ROTULO: Partial<Record<SituacaoEdital, string>> = { acompanhando: "Acompanhar", descartado: "Descartar" };
const PRINCIPAL: SituacaoEdital[] = ["inscrever", "aprovado", "contratado"];

export function BotoesSituacao({ id, atual }: { id: string; atual: SituacaoEdital }) {
  const avisar = useAviso();
  const router = useRouter();
  const [salvando, iniciar] = useTransition();
  const mudar = (situacao: SituacaoEdital, voltar = false) =>
    iniciar(async () => {
      const r = await acaoMudarSituacao({ id, situacao });
      if (!r.ok) return avisar({ tom: "risco", texto: r.mensagem });
      avisar({ tom: "ok", texto: voltar ? `Voltou para “${NOME_SITUACAO_EDITAL[situacao]}”` : `Marcado como “${NOME_SITUACAO_EDITAL[situacao]}”` });
      router.refresh();
    });

  const anterior = ANTERIOR[atual];
  return (
    <div className="flex flex-wrap gap-2">
      {PROXIMAS[atual].map((s) => (
        <Botao
          key={s}
          variante={PRINCIPAL.includes(s) ? "primario" : s === "descartado" ? "fantasma" : "secundario"}
          icone={ICONE_SITUACAO[s]}
          disabled={salvando}
          onClick={() => mudar(s)}
        >
          {ROTULO[s] ?? NOME_SITUACAO_EDITAL[s]}
        </Botao>
      ))}
      {anterior && (
        <Botao variante="fantasma" icone={RotateCcw} disabled={salvando} onClick={() => mudar(anterior, true)}>
          {anterior === "nova" ? "Desfazer decisão" : `Voltar para “${NOME_SITUACAO_EDITAL[anterior]}”`}
        </Botao>
      )}
    </div>
  );
}
