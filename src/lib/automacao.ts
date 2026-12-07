// Dados da tela de Automação: as rotinas que rodam sozinhas (Muse, busca de editais das 6h),
// os usos do Claude e o que espera a decisão de um sócio. Usado também no menu e no Início.
import "server-only";
import { cache } from "react";
import { estadoIa, liberarIa } from "./ia/estado";
import { iaConfigurada, modeloDe } from "./ia/claude";
import { HORARIOS_MUSE, HORARIOS_RADAR, maisRecente, pendenciasDaMuse, resumoUsoIa, situacaoRotina, type SituacaoRotina } from "./regras/automacao";
import { FINALIDADES_IA, inicioDoMes, type FinalidadeIa } from "./regras/ia";
import { sugestoesAbertas, type ItemMuse, type SugestaoPost, type TipoMuse } from "./regras/muse";
import { NOME_FONTE } from "./regras/radar-editais";
import { listarExecucoesRecentesRadar, listarRelatoriosMuseDoTipo, listarSugestoesDecididas, listarUsosIa } from "./repositorio";

export type Pendencias = { sugestoes: SugestaoPost[]; emails: ItemMuse[]; campanhas: ItemMuse[]; total: number };

/** O que espera um sócio: sugestões de post, e-mails urgentes e campanhas da Muse. Uma leitura por requisição. */
export const lerPendencias = cache(async (): Promise<Pendencias> => {
  const [sugestoes, decididas, emails, anuncios] = await Promise.all([
    listarRelatoriosMuseDoTipo("sugestoes", 7),
    listarSugestoesDecididas(30),
    listarRelatoriosMuseDoTipo("email", 2),
    listarRelatoriosMuseDoTipo("anuncios", 2),
  ]);
  const abertas = sugestoesAbertas(sugestoes, decididas);
  const muse = pendenciasDaMuse(maisRecente(emails), maisRecente(anuncios));
  return { sugestoes: abertas, ...muse, total: abertas.length + muse.emails.length + muse.campanhas.length };
});

export type TomSituacao = "ok" | "alerta" | "risco" | "neutro" | "info";
export type Agente = {
  id: string;
  nome: string;
  quem: "Muse AI" | "Painel" | "Claude";
  quando: string;
  situacao: { tom: TomSituacao; texto: string };
  /** Detalhe da situação (ex.: motivo de bloqueio ou fontes com falha). */
  detalhe?: string;
  ultima: string | null;
  /** Custo de IA no mês (R$); null quando a rotina não usa IA paga. */
  custoMes: number | null;
  href: string;
};

const ROTINAS_MUSE: { tipo: TipoMuse; nome: string; href: string }[] = [
  { tipo: "email", nome: "Análise do e-mail", href: "/email" },
  { tipo: "postagens", nome: "Publicação de posts", href: "/posts" },
  { tipo: "sugestoes", nome: "Sugestões de posts", href: "/posts" },
  { tipo: "redes", nome: "Relatório das redes", href: "/muse" },
  { tipo: "anuncios", nome: "Anúncios no Meta Ads", href: "/muse" },
];

const NOME_IA: Record<FinalidadeIa, { nome: string; href: string }> = {
  diagnostico: { nome: "Relatório e plano do lead", href: "/leads" },
  edital: { nome: "Análise de edital", href: "/editais" },
  contrato: { nome: "Escopo de contrato", href: "/contratos" },
};

const SITUACAO_ROTINA: Record<SituacaoRotina, { tom: TomSituacao; texto: string }> = {
  em_dia: { tom: "ok", texto: "Em dia" },
  atrasada: { tom: "alerta", texto: "Atrasada" },
  sem_registro: { tom: "neutro", texto: "Sem envio ainda" },
};

const maisNova = (datas: (string | null | undefined)[]) => datas.filter((d): d is string => !!d).sort().at(-1) ?? null;

/** Todas as rotinas e usos de IA, com situação, última execução e custo no mês. */
export async function lerAgentes(agora = new Date()): Promise<{ agentes: Agente[]; ia: Awaited<ReturnType<typeof estadoIa>> }> {
  const inicio = inicioDoMes(agora);
  const noventaDias = new Date(agora.getTime() - 90 * 86_400_000);
  const [muse, execucoes, usos, ia] = await Promise.all([
    Promise.all(ROTINAS_MUSE.map((r) => listarRelatoriosMuseDoTipo(r.tipo, 3).catch(() => []))),
    listarExecucoesRecentesRadar().catch(() => []),
    listarUsosIa(noventaDias).catch(() => []),
    estadoIa(),
  ]);

  const agentes: Agente[] = ROTINAS_MUSE.map((r, i) => {
    const ultima = maisNova(muse[i]!.map((x) => x.atualizadoEm));
    return { id: `muse-${r.tipo}`, nome: r.nome, quem: "Muse AI", quando: "Todo dia, 9h e 16h", situacao: SITUACAO_ROTINA[situacaoRotina(ultima, agora, HORARIOS_MUSE)], ultima, custoMes: null, href: r.href };
  });

  // Busca de editais: a última execução de cada fonte diz se alguma está falhando.
  const ultimaPorFonte = new Map<string, (typeof execucoes)[number]>();
  for (const e of [...execucoes].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))) if (!ultimaPorFonte.has(e.fonte)) ultimaPorFonte.set(e.fonte, e);
  const falhando = [...ultimaPorFonte.values()].filter((e) => !e.ok).map((e) => NOME_FONTE[e.fonte] ?? e.fonte);
  const ultimaRadar = maisNova(execucoes.map((e) => e.criadoEm));
  const sitRadar = situacaoRotina(ultimaRadar, agora, HORARIOS_RADAR);
  agentes.push({
    id: "radar",
    nome: "Busca de editais e alertas",
    quem: "Painel",
    quando: "Todo dia, 6h",
    situacao: falhando.length && sitRadar === "em_dia" ? { tom: "alerta", texto: "Com falha" } : SITUACAO_ROTINA[sitRadar],
    detalhe: falhando.length ? `Fonte com falha: ${falhando.join(", ")}` : undefined,
    ultima: ultimaRadar,
    custoMes: null,
    href: "/editais",
  });

  const resumo = resumoUsoIa(usos, inicio);
  const ligada = iaConfigurada();
  const bloqueios = ligada ? await Promise.all(FINALIDADES_IA.map((f) => liberarIa(f).catch(() => "Não foi possível conferir o gasto."))) : [];
  FINALIDADES_IA.forEach((f, i) => {
    const bloqueio = bloqueios[i];
    agentes.push({
      id: `ia-${f}`,
      nome: NOME_IA[f].nome,
      quem: "Claude",
      quando: "Quando um sócio aperta o botão",
      situacao: !ligada ? { tom: "neutro", texto: "Exemplo, sem custo" } : bloqueio ? { tom: "alerta", texto: "Bloqueado" } : { tom: "ok", texto: "Ligado" },
      detalhe: !ligada ? "Sem a chave da API, o botão monta um exemplo." : (bloqueio ?? `Modelo ${modeloDe(f)}`),
      ultima: resumo[f].ultima,
      custoMes: resumo[f].custoMes,
      href: NOME_IA[f].href,
    });
  });

  return { agentes, ia };
}
