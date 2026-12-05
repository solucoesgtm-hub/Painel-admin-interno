// Peças comuns da busca de editais: etiquetas de encaixe e de situação, perfil usado no encaixe.
import { Archive, CheckCircle2, CircleHelp, Eye, Flag, Handshake, Hourglass, Send, Sparkle, XCircle, type LucideIcon } from "lucide-react";
import { Etiqueta, type Tom } from "@/components/ui/base";
import { NOME_ENCAIXE, NOME_SITUACAO_EDITAL, type NivelEncaixe, type SituacaoEdital } from "@/lib/regras/radar-editais";

export { perfilDaEmpresa } from "@/lib/regras/radar-editais";

const TOM_ENCAIXE: Record<NivelEncaixe, Tom> = { encaixa: "ok", talvez: "alerta", nao: "risco" };
const ICONE_ENCAIXE: Record<NivelEncaixe, LucideIcon> = { encaixa: CheckCircle2, talvez: CircleHelp, nao: XCircle };

export function EtiquetaEncaixe({ nivel }: { nivel: NivelEncaixe }) {
  return (
    <Etiqueta tom={TOM_ENCAIXE[nivel]} icone={ICONE_ENCAIXE[nivel]}>
      {NOME_ENCAIXE[nivel]}
    </Etiqueta>
  );
}

export const TOM_SITUACAO: Record<SituacaoEdital, Tom> = {
  nova: "info",
  acompanhando: "neutro",
  inscrever: "alerta",
  enviado: "info",
  avaliacao: "alerta",
  aprovado: "ok",
  reprovado: "risco",
  contratado: "ok",
  descartado: "neutro",
};
export const ICONE_SITUACAO: Record<SituacaoEdital, LucideIcon> = {
  nova: Sparkle,
  acompanhando: Eye,
  inscrever: Flag,
  enviado: Send,
  avaliacao: Hourglass,
  aprovado: CheckCircle2,
  reprovado: XCircle,
  contratado: Handshake,
  descartado: Archive,
};

export function EtiquetaSituacao({ situacao }: { situacao: SituacaoEdital }) {
  return <Etiqueta tom={TOM_SITUACAO[situacao]} icone={ICONE_SITUACAO[situacao]}>{NOME_SITUACAO_EDITAL[situacao]}</Etiqueta>;
}
