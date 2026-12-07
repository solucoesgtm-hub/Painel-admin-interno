import "server-only";
// Radar de editais: lê cada fonte oficial e grava o resultado. Uma fonte com erro não para as outras:
// a falha fica registrada e aparece na tela de Editais.
import { FONTES_EDITAIS, type EditalEncontrado, type FonteEdital } from "@/lib/regras/radar-editais";
import { modoDemo, registrarFalhaRadar, salvarRadar } from "@/lib/repositorio";
import { buscarBndes } from "./fontes/bndes";
import { buscarCnpq } from "./fontes/cnpq";
import { buscarFapes } from "./fontes/fapes";
import { buscarFinep } from "./fontes/finep";
import { buscarPncp } from "./fontes/pncp";

const LEITORES: Record<FonteEdital, () => Promise<EditalEncontrado[]>> = {
  fapes: () => buscarFapes(),
  finep: () => buscarFinep(),
  cnpq: () => buscarCnpq(),
  bndes: () => buscarBndes(),
  pncp: () => buscarPncp(),
};

/** Fontes que respondem em segundos. O PNCP leva alguns minutos e só roda na rotina diária. */
export const FONTES_RAPIDAS = FONTES_EDITAIS.filter((f) => f !== "pncp");

export type ResultadoRadar = { fonte: FonteEdital; ok: boolean; encontrados: number; novos: number; novasChaves: string[]; erro?: string };

export async function executarRadar(fontes: readonly FonteEdital[] = FONTES_EDITAIS): Promise<ResultadoRadar[]> {
  return Promise.all(
    fontes.map(async (fonte) => {
      try {
        // A demonstração não acessa a internet nem guarda dados reais.
        const lista = modoDemo ? [] : await LEITORES[fonte]();
        const r = await salvarRadar(fonte, lista);
        return { fonte, ok: true, ...r };
      } catch (e) {
        // "fetch failed" sozinho não diz nada: junta a causa (ex.: ECONNRESET, certificado, tempo esgotado).
        const causa = e instanceof Error && e.cause instanceof Error ? ((e.cause as Error & { code?: string }).code ?? e.cause.message) : null;
        const erro = (e instanceof Error ? e.message : "Erro desconhecido.") + (causa ? ` (${causa})` : "");
        await registrarFalhaRadar(fonte, erro).catch(() => {});
        return { fonte, ok: false, encontrados: 0, novos: 0, novasChaves: [], erro };
      }
    }),
  );
}
