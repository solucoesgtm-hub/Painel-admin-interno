"use client";
// Botão de copiar texto (rascunhos da Muse), com retorno visível e aviso se o navegador recusar.
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Botao } from "@/components/ui/base";
import { useAviso } from "@/components/ui/toast";

export function BotaoCopiar({ texto, rotulo = "Copiar rascunho" }: { texto: string; rotulo?: string }) {
  const avisar = useAviso();
  const [copiado, setCopiado] = useState(false);
  return (
    <Botao
      variante="secundario"
      icone={copiado ? Check : Copy}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texto);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 2000);
        } catch {
          avisar({ tom: "risco", texto: "Não foi possível copiar. Selecione o texto e copie à mão." });
        }
      }}
    >
      {copiado ? "Copiado" : rotulo}
    </Botao>
  );
}
