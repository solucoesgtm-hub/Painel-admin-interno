// Peças comuns da busca de editais: etiquetas de encaixe e de situação, perfil usado no encaixe.
import { CheckCircle2, CircleHelp, XCircle, type LucideIcon } from "lucide-react";
import { Etiqueta, type Tom } from "@/components/ui/base";
import { NOME_ENCAIXE, NOME_SITUACAO_EDITAL, PERFIL_GTM_PADRAO, type NivelEncaixe, type PerfilEncaixe, type SituacaoEdital } from "@/lib/regras/radar-editais";
import type { DadosEmpresa } from "@/lib/regras/empresa";

const TOM_ENCAIXE: Record<NivelEncaixe, Tom> = { encaixa: "ok", talvez: "alerta", nao: "risco" };
const ICONE_ENCAIXE: Record<NivelEncaixe, LucideIcon> = { encaixa: CheckCircle2, talvez: CircleHelp, nao: XCircle };

export function EtiquetaEncaixe({ nivel }: { nivel: NivelEncaixe }) {
  return (
    <Etiqueta tom={TOM_ENCAIXE[nivel]} icone={ICONE_ENCAIXE[nivel]}>
      {NOME_ENCAIXE[nivel]}
    </Etiqueta>
  );
}

export const TOM_SITUACAO: Record<SituacaoEdital, Tom> = { nova: "info", acompanhando: "neutro", inscrever: "alerta", enviado: "ok", descartado: "neutro" };

export function EtiquetaSituacao({ situacao }: { situacao: SituacaoEdital }) {
  return <Etiqueta tom={TOM_SITUACAO[situacao]}>{NOME_SITUACAO_EDITAL[situacao]}</Etiqueta>;
}

/** Perfil do encaixe: o padrão da GTM com a data de abertura do cadastro em Nossa empresa. */
export function perfilDaEmpresa(empresa: DadosEmpresa): PerfilEncaixe {
  return { ...PERFIL_GTM_PADRAO, abertura: empresa.abertura || null };
}
