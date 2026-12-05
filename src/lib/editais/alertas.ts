import "server-only";
// Envia os alertas do radar de editais e das certidões por notificação (Web Push) para todos os sócios.
// As regras do que vira alerta ficam em regras/alertas-editais.ts.
import { avisoEditaisNovos, avisoFalhaFontes, fontesComFalha, lembretesDePrazo } from "@/lib/regras/alertas-editais";
import { avaliarEncaixe, perfilDaEmpresa } from "@/lib/regras/radar-editais";
import { hojeISO } from "@/lib/formato";
import { avisosDeVencimento } from "@/lib/regras/documentos";
import { buscarEmpresa, listarDocumentos, listarEditaisRadar, listarExecucoesRecentesRadar, notificarSocios } from "@/lib/repositorio";
import type { ResultadoRadar } from "./radar";

export type ResumoAlertas = { novos: boolean; lembretes: number; falhas: string[]; certidoes: number };

/**
 * Depois de uma busca: avisa dos editais novos que encaixam e das fontes com duas falhas seguidas.
 * Com `lembretes`, também manda os lembretes de prazo (a rotina diária faz isso uma vez por dia).
 */
export async function enviarAlertasDoRadar(resultado: ResultadoRadar[], opcoes: { lembretes: boolean }): Promise<ResumoAlertas> {
  const [editais, empresa, execucoes] = await Promise.all([listarEditaisRadar(), buscarEmpresa(), listarExecucoesRecentesRadar()]);
  const perfil = perfilDaEmpresa(empresa);
  const agora = new Date();

  const chavesNovas = new Set(resultado.flatMap((r) => r.novasChaves.map((c) => `${r.fonte}|${c}`)));
  const novos = editais
    .filter((e) => chavesNovas.has(`${e.fonte}|${e.chaveFonte}`))
    .map((e) => ({ id: e.id, titulo: e.titulo, nivel: avaliarEncaixe(e, perfil, agora).nivel }));

  const avisos = [avisoEditaisNovos(novos), avisoFalhaFontes(fontesComFalha(execucoes))];
  // Lembretes do dia (só na rotina das 6h): prazos de editais e certidões vencendo.
  const lembretes = opcoes.lembretes ? lembretesDePrazo(editais, agora) : [];
  const certidoes = opcoes.lembretes ? avisosDeVencimento(await listarDocumentos().catch(() => []), hojeISO()) : [];
  for (const aviso of [...avisos, ...lembretes, ...certidoes]) if (aviso) await notificarSocios(aviso).catch(() => 0);

  return { novos: !!avisos[0], lembretes: lembretes.length, falhas: fontesComFalha(execucoes), certidoes: certidoes.length };
}
