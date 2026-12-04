"use client";
// Partes interativas da tela da Muse: marcar o envio como lido e copiar um rascunho.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Check, CheckCheck, Copy } from "lucide-react";
import { Botao } from "@/components/ui/base";
import { useAviso } from "@/components/ui/toast";
import type { TurnoMuse } from "@/lib/regras/muse";
import { acaoMarcarMuseLido } from "./acoes";

export function BotaoMarcarLido({ data, turno }: { data: string; turno: TurnoMuse }) {
  const avisar = useAviso();
  const router = useRouter();
  const [salvando, iniciar] = useTransition();
  return (
    <Botao
      icone={CheckCheck}
      disabled={salvando}
      onClick={() =>
        iniciar(async () => {
          const r = await acaoMarcarMuseLido({ data, turno });
          if (!r.ok) return avisar({ tom: "risco", texto: r.mensagem });
          avisar({ tom: "ok", texto: "Relatórios marcados como lidos" });
          router.refresh();
        })
      }
    >
      {salvando ? "Marcando…" : "Marcar como lido"}
    </Botao>
  );
}

export function BotaoCopiar({ texto }: { texto: string }) {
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
      {copiado ? "Copiado" : "Copiar rascunho"}
    </Botao>
  );
}
