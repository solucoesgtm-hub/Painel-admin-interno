"use client";
// Arquivar o lead: sai do funil, das contas do Início e dos lembretes, mas a ficha e o histórico ficam.
import { Archive, ArchiveRestore } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Botao } from "@/components/ui/base";
import { useConfirmar } from "@/components/ui/confirmar";
import { useAviso } from "@/components/ui/toast";
import { acaoArquivarLead } from "../acoes";

export function BotaoArquivarLead({ leadId, nome, arquivado }: { leadId: string; nome: string; arquivado: boolean }) {
  const router = useRouter();
  const avisar = useAviso();
  const confirmar = useConfirmar();
  const [salvando, iniciar] = useTransition();

  if (arquivado)
    return (
      <Botao
        variante="secundario"
        icone={ArchiveRestore}
        disabled={salvando}
        onClick={() =>
          iniciar(async () => {
            const r = await acaoArquivarLead({ leadId, arquivar: false });
            if (!r.ok) return avisar({ tom: "risco", texto: r.mensagem });
            avisar({ tom: "ok", texto: "Lead desarquivado: de volta ao funil" });
            router.refresh();
          })
        }
      >
        Desarquivar
      </Botao>
    );

  return (
    <Botao
      variante="fantasma"
      icone={Archive}
      onClick={async () => {
        const ok = await confirmar({
          titulo: "Arquivar lead?",
          descricao: (
            <>
              <strong className="font-medium text-tinta">{nome}</strong> sai do funil e das contas do Início. A ficha, os diagnósticos e o histórico continuam guardados, e dá para devolver ao funil quando quiser.
            </>
          ),
          rotulo: "Arquivar",
          perigo: false,
          icone: Archive,
          pendente: "Arquivando…",
          acao: async () => {
            const r = await acaoArquivarLead({ leadId, arquivar: true });
            if (!r.ok) throw new Error(r.mensagem);
          },
        });
        if (!ok) return;
        avisar({ tom: "ok", texto: "Lead arquivado" });
        router.push("/leads");
      }}
    >
      Arquivar
    </Botao>
  );
}
