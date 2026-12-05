// Análise de exemplo, montada sem IA a partir da lista oficial (demonstração ou chave não configurada).
// Não lê o PDF: deixa claro o que precisa ser conferido no edital e marca todo requisito como "verificar".
import type { AnaliseEdital } from "@/lib/regras/analise-edital";
import { NOME_PUBLICO, type EditalRadar } from "@/lib/regras/radar-editais";
import { brl } from "@/lib/formato";

const NAO = "Não informado na lista oficial: conferir no edital.";

export function exemploAnaliseEdital(e: EditalRadar): AnaliseEdital {
  const prazo = e.prazo ? e.prazo.slice(0, 10) : null;
  return {
    resumo: `${e.resumo || e.titulo}\n\nEsta é uma análise de exemplo, montada sem IA a partir da lista oficial do ${e.orgao}. Com a IA ligada, o botão Analisar lê o PDF do edital e preenche cronograma, critérios, documentos e requisitos com página e trecho.`,
    objetivo: e.tema ? `Tema: ${e.tema}.` : NAO,
    publicoElegivel: e.publico.length ? e.publico.map((p) => NOME_PUBLICO[p]).join(", ") : NAO,
    valores: {
      porProjeto: e.valor !== null && e.valorRotulo === "por projeto" ? `Até ${brl(e.valor)} por projeto.` : NAO,
      total: e.valor !== null && e.valorRotulo !== "por projeto" ? `${brl(e.valor)} (${e.valorRotulo ?? "valor da lista"}).` : NAO,
      contrapartida: NAO,
      usoDoRecurso: NAO,
    },
    cronograma: prazo
      ? [{ etapa: "Fim das inscrições", data: prazo.split("-").reverse().join("/"), dataIso: prazo, pagina: null }]
      : [],
    fases: [],
    criterios: [],
    // Sem ler o PDF: os documentos que esse tipo de chamada costuma pedir, para conferir no edital.
    documentos: (e.tipo === "licitacao"
      ? ["Certidões negativas federal, estadual e municipal", "Certificado de regularidade do FGTS (CRF)", "Certidão negativa de débitos trabalhistas (CNDT)", "CCMEI ou ato constitutivo", "Atestado de capacidade técnica"]
      : ["CCMEI ou ato constitutivo", "Cartão CNPJ", "Certidões negativas federal e do FGTS", "Certidão negativa de débitos trabalhistas (CNDT)"]
    ).map((documento) => ({ documento, quando: "Costuma ser pedido: conferir no edital", pagina: null })),
    requisitos: [
      { texto: "Porte aceito (MEI, micro ou startup)", eliminatorio: true, marcacao: "verificar", pagina: null, trecho: "", perfil: "GTM é MEI" },
      { texto: "Sede ou atuação no estado exigido", eliminatorio: true, marcacao: "verificar", pagina: null, trecho: "", perfil: "Sede no ES" },
      { texto: "Regularidade fiscal (certidões negativas)", eliminatorio: true, marcacao: "verificar", pagina: null, trecho: "", perfil: "Conferir em Documentos e certidões" },
    ],
    pontosAtencao: ["Exemplo sem IA: nenhum ponto foi lido do PDF. Abra o edital oficial antes de decidir."],
    recomendacao: { decisao: "avaliar", texto: "Sem a leitura do edital, a decisão fica para os sócios depois de abrir o PDF oficial." },
  };
}
