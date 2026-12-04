import "server-only";
// Radar de editais: lê cada fonte oficial e grava o resultado. Uma fonte com erro não para as outras:
// a falha fica registrada e aparece na tela de Editais.
import type { EditalEncontrado, FonteEdital } from "@/lib/regras/radar-editais";
import { modoDemo, registrarFalhaRadar, salvarRadar } from "@/lib/repositorio";
import { buscarBndes } from "./fontes/bndes";
import { buscarCnpq } from "./fontes/cnpq";
import { buscarFapes } from "./fontes/fapes";
import { buscarFinep } from "./fontes/finep";

const LEITORES: Record<FonteEdital, () => Promise<EditalEncontrado[]>> = {
  fapes: () => buscarFapes(),
  finep: () => buscarFinep(),
  cnpq: () => buscarCnpq(),
  bndes: () => buscarBndes(),
};

export type ResultadoRadar = { fonte: FonteEdital; ok: boolean; encontrados: number; novos: number; erro?: string };

export async function executarRadar(): Promise<ResultadoRadar[]> {
  return Promise.all(
    (Object.keys(LEITORES) as FonteEdital[]).map(async (fonte) => {
      try {
        // A demonstração não acessa a internet nem guarda dados reais.
        const lista = modoDemo ? [] : await LEITORES[fonte]();
        const r = await salvarRadar(fonte, lista);
        return { fonte, ok: true, ...r };
      } catch (e) {
        const erro = e instanceof Error ? e.message : "Erro desconhecido.";
        await registrarFalhaRadar(fonte, erro).catch(() => {});
        return { fonte, ok: false, encontrados: 0, novos: 0, erro };
      }
    }),
  );
}
