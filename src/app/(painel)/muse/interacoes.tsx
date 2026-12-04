"use client";
// Parte interativa da tela da Muse: marcar o envio como lido.
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CheckCheck } from "lucide-react";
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
