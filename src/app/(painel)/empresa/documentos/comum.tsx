// Etiqueta da situação de um documento (ícone + texto), usada na tela de documentos, em Nossa empresa e na ficha do edital.
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Etiqueta } from "@/components/ui/base";
import type { SituacaoDocumento } from "@/lib/regras/documentos";

export function EtiquetaDocumento({ situacao }: { situacao: SituacaoDocumento }) {
  if (situacao.tipo === "vencido")
    return <Etiqueta tom="risco" icone={XCircle}>Vencida há {situacao.dias} {situacao.dias === 1 ? "dia" : "dias"}</Etiqueta>;
  if (situacao.tipo === "vence")
    return (
      <Etiqueta tom="alerta" icone={AlertTriangle}>
        {situacao.dias === 0 ? "Vence hoje" : `Vence em ${situacao.dias} ${situacao.dias === 1 ? "dia" : "dias"}`}
      </Etiqueta>
    );
  return <Etiqueta tom="ok" icone={CheckCircle2}>{situacao.dias === null ? "Em dia" : "Válida"}</Etiqueta>;
}
