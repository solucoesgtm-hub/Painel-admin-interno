// Alertas do radar de editais (etapa 4): o que vira notificação no celular dos sócios.
// - editais novos que encaixam com a GTM (depois de cada busca);
// - prazo chegando dos editais marcados "Vamos inscrever" (7, 3 e 1 dia antes);
// - fonte que falhou duas vezes seguidas (avisa uma vez, não todo dia).
// Tudo puro, com testes em alertas-editais.test.ts.
import { NOME_FONTE, type EditalRadar, type ExecucaoRadar, type FonteEdital, type NivelEncaixe } from "./radar-editais";

export type AvisoEdital = { titulo: string; texto: string; url: string };

const curto = (t: string, n = 90) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/** Aviso dos editais novos de uma busca. Só avisa quando algum encaixa; os "talvez" entram na contagem do texto. */
export function avisoEditaisNovos(novos: { id: string; titulo: string; nivel: NivelEncaixe }[]): AvisoEdital | null {
  const encaixam = novos.filter((n) => n.nivel === "encaixa");
  if (encaixam.length === 0) return null;
  const talvez = novos.filter((n) => n.nivel === "talvez").length;
  const titulo = encaixam.length === 1 ? "Edital novo que encaixa com a GTM" : `${encaixam.length} editais novos encaixam com a GTM`;
  const extra = talvez > 0 ? ` (+${talvez} para avaliar)` : "";
  return {
    titulo,
    texto: `${curto(encaixam[0]!.titulo)}${encaixam.length > 1 ? ` e mais ${encaixam.length - 1}` : ""}${extra}.`,
    // Com um só, abre a ficha; com vários, a lista já filtrada.
    url: encaixam.length === 1 ? `/editais/${encaixam[0]!.id}` : "/editais?encaixe=encaixa",
  };
}

/** Dias antes do prazo em que os sócios recebem lembrete. */
export const DIAS_LEMBRETE = [7, 3, 1] as const;

const diaBrasilia = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/** Dias de calendário (horário de Brasília) entre hoje e o prazo: 0 = hoje, 1 = amanhã. */
export function diasDeCalendario(prazo: string, agora = new Date()): number {
  return Math.round((Date.parse(diaBrasilia(new Date(prazo))) - Date.parse(diaBrasilia(agora))) / 86_400_000);
}

/** Lembretes de prazo dos editais que os sócios decidiram inscrever (situação "inscrever"). */
export function lembretesDePrazo(editais: Pick<EditalRadar, "id" | "titulo" | "prazo" | "situacao">[], agora = new Date()): AvisoEdital[] {
  const saida: AvisoEdital[] = [];
  for (const e of editais) {
    if (e.situacao !== "inscrever" || !e.prazo || Date.parse(e.prazo) < agora.getTime()) continue;
    const dias = diasDeCalendario(e.prazo, agora);
    if (!(DIAS_LEMBRETE as readonly number[]).includes(dias)) continue;
    saida.push({
      titulo: dias === 1 ? "Prazo de edital termina amanhã" : `Prazo de edital em ${dias} dias`,
      texto: `${curto(e.titulo)}. Prazo: ${new Date(e.prazo).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}.`,
      url: `/editais/${e.id}`,
    });
  }
  return saida;
}

/** Quantas falhas seguidas disparam o aviso. */
export const FALHAS_PARA_AVISAR = 2;

/**
 * Fontes que acabaram de chegar a duas falhas seguidas. `execucoes` traz as execuções recentes,
 * de qualquer ordem. Avisa só na segunda falha: na terceira em diante, o aviso já foi dado.
 */
export function fontesComFalha(execucoes: Pick<ExecucaoRadar, "fonte" | "ok" | "criadoEm">[]): FonteEdital[] {
  const porFonte = new Map<FonteEdital, Pick<ExecucaoRadar, "ok" | "criadoEm">[]>();
  for (const x of execucoes) porFonte.set(x.fonte, [...(porFonte.get(x.fonte) ?? []), x]);
  const saida: FonteEdital[] = [];
  for (const [fonte, lista] of porFonte) {
    const ordem = [...lista].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
    const seguidas = ordem.findIndex((x) => x.ok);
    const falhas = seguidas === -1 ? ordem.length : seguidas;
    if (falhas === FALHAS_PARA_AVISAR) saida.push(fonte);
  }
  return saida;
}

export function avisoFalhaFontes(fontes: FonteEdital[]): AvisoEdital | null {
  if (fontes.length === 0) return null;
  const nomes = fontes.map((f) => NOME_FONTE[f]).join(", ");
  return {
    titulo: "Radar de editais com falha",
    texto: `${nomes} não ${fontes.length === 1 ? "respondeu" : "responderam"} nas duas últimas buscas. Os editais dessa fonte podem estar desatualizados.`,
    url: "/editais",
  };
}
