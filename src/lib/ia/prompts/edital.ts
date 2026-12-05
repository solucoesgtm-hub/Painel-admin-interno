// Texto enviado à IA para analisar um edital: o PDF oficial vai como documento; aqui ficam as regras,
// o perfil da GTM e os dados que o radar já tem. O texto de sistema é fixo (fica em cache).
import type { DadosEmpresa } from "@/lib/regras/empresa";
import { NOME_PUBLICO, NOME_TIPO_EDITAL, type EditalRadar, type PerfilEncaixe } from "@/lib/regras/radar-editais";

export const SISTEMA_EDITAL = `Você é analista de editais de fomento da GTM Soluções, uma empresa pequena (MEI) que faz software e IA para comércio e serviços.
Leia o edital em PDF anexado e preencha a análise em português do Brasil, de forma objetiva, para os sócios decidirem se vale se inscrever.

Regras:
- Use só o que está no PDF. Não invente datas, valores, pesos nem exigências. Quando o edital não disser, escreva "Não informado no edital".
- Em cada item com "pagina", informe o número da página do PDF onde a informação aparece. Se não achou, use null.
- Cronograma: todas as etapas com data (inscrição, resultado, recursos, contratação). Em "dataIso", a data final da etapa (AAAA-MM-DD) só se for uma data exata.
- Critérios de avaliação: cada critério com o peso ou a pontuação máxima, como está no edital.
- Requisitos: os de elegibilidade e os eliminatórios (porte, tempo de CNPJ, sede, regularidade fiscal, equipe, contrapartida, parceria com ICT).
  Marque "atende", "nao_atende" ou "verificar" comparando com o perfil da GTM enviado. Em "trecho", copie a frase do edital que sustenta o requisito.
  Sem página e trecho, a marcação será tratada como "verificar". Na dúvida, "verificar".
- Pontos de atenção: o que pode eliminar a GTM, prazos curtos, documentos difíceis, contrapartidas e armadilhas.
- Recomendação: "inscrever", "avaliar" ou "nao_inscrever", com a justificativa em poucas frases.`;

export function mensagemDoEdital(e: EditalRadar, empresa: DadosEmpresa, perfil: PerfilEncaixe): string {
  const linhas = [
    "## Perfil da GTM",
    `- Porte: ${perfil.porte.toUpperCase()}`,
    `- Sede: ${empresa.municipio || "não cadastrada"} (${perfil.uf})`,
    `- Abertura do CNPJ: ${empresa.abertura || "não cadastrada"}`,
    `- Atividade principal: ${empresa.atividadePrincipal || "não cadastrada"}`,
    empresa.atividadesSecundarias ? `- Atividades secundárias: ${empresa.atividadesSecundarias.split("\n").filter(Boolean).join("; ")}` : "",
    empresa.capitalSocial ? `- Capital social: ${empresa.capitalSocial}` : "",
    "- Equipe: 3 sócios; sem pesquisador com doutorado e sem vínculo formal com universidade, salvo se o edital permitir parceria.",
    "- Faz: software sob medida, automação e agentes de IA para atendimento, comércio e serviços.",
    "",
    "## O que o radar já sabe (lista oficial)",
    `- Órgão: ${e.orgao}`,
    `- Título: ${e.titulo}`,
    `- Tipo: ${NOME_TIPO_EDITAL[e.tipo]}`,
    e.publico.length ? `- Público: ${e.publico.map((p) => NOME_PUBLICO[p]).join(", ")}` : "",
    e.prazo ? `- Prazo na lista: ${e.prazo.slice(0, 10)}` : "",
    e.resumo ? `- Resumo da lista: ${e.resumo.slice(0, 1200)}` : "",
    "",
    `Hoje é ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Analise o edital anexado.`,
  ];
  return linhas.filter((l) => l !== "").join("\n");
}
