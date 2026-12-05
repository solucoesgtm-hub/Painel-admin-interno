// PNCP (Portal Nacional de Contratações Públicas): licitações e dispensas com propostas abertas.
// Aqui a GTM vende ao governo (não é fomento). Duas leituras, pelas APIs públicas do portal:
// - Espírito Santo: todas as contratações abertas (API de consulta), filtradas por tema de software;
// - Brasil: a busca do portal com termos bem específicos (desenvolvimento de software, IA, chatbot).
// O PNCP às vezes derruba a conexão: cada pedido tenta de novo antes de desistir.
import { semAcento, textoLimpo, type EditalEncontrado } from "@/lib/regras/radar-editais";

const BASE = "https://pncp.gov.br";
const CABECALHOS = { "user-agent": "GTMHub/1.0 (radar de editais)", accept: "application/json" };

/** Temas de software, sistemas e automação (sem acento). O encaixe depois separa o que é revenda ou equipamento. */
const TEMA_SOFTWARE =
  /\b(software|sistemas? (de gestao|informatizad|web|integrad|de informac|de atendimento|eletronic)|aplicativo|app\b|plataforma (digital|web|tecnologica|online)|tecnologia da informacao|desenvolvimento de (sistema|software|aplicativo|site|portal|solucao)|site institucional|portal (web|institucional|da transparencia)|chatbot|inteligencia artificial|automacao|atendimento (virtual|digital|automatizado)|solucao tecnologica|servicos? de informatica|fabrica de software|licenca de uso)/;

/** Termos da busca nacional: só o que é bem próximo do que a GTM faz. */
export const TERMOS_BRASIL = ["desenvolvimento de software", "inteligência artificial", "chatbot", "automação de atendimento"];

export type ContratacaoPncp = {
  numeroControlePNCP?: string;
  objetoCompra?: string;
  informacaoComplementar?: string | null;
  modalidadeNome?: string;
  dataEncerramentoProposta?: string | null;
  valorTotalEstimado?: number | null;
  anoCompra?: number;
  sequencialCompra?: number;
  numeroCompra?: string;
  orgaoEntidade?: { cnpj?: string; razaoSocial?: string };
  unidadeOrgao?: { municipioNome?: string; ufSigla?: string };
  linkSistemaOrigem?: string | null;
};

/** Item da busca do portal (formato diferente da API de consulta). */
export type ItemBuscaPncp = {
  numero_controle_pncp?: string;
  description?: string;
  title?: string;
  item_url?: string;
  orgao_nome?: string;
  orgao_cnpj?: string;
  ano?: string;
  numero_sequencial?: string;
  municipio_nome?: string;
  uf?: string;
  modalidade_licitacao_nome?: string;
  data_fim_vigencia?: string | null;
  valor_total_estimado?: number | null;
  cancelado?: boolean;
};

/** Datas do PNCP vêm sem fuso, no horário de Brasília. */
function comFuso(d: string | null | undefined): string | null {
  if (!d || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(d)) return null;
  const iso = `${d.slice(0, 16)}:00-03:00`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

const linkEdital = (cnpj: string, ano: string | number, seq: string | number) => `${BASE}/app/editais/${cnpj}/${ano}/${seq}`;

/** Objetos que citam sistema ou software, mas são outra coisa (energia, impressão, seguro, equipamento). */
const FORA_DO_TEMA =
  /\b(microgeracao|fotovoltaic\w*|energia (eletrica|solar)|impressao|impressoras?|seguradora|seguros?|tablets?|monitores|equipamentos? (medicos|hospitalares|laboratoriais)|telemarketing|veiculos?|combustive(l|is)|obras?|engenharia civil|cameras?|videomonitoramento)\b/;

/** Tira o prefixo da plataforma de compras ("[Portal de Compras Públicas] - ") do objeto. */
export const semPrefixo = (objeto: string) => objeto.replace(/^\s*\[[^\]]{2,60}\]\s*-?\s*/, "");

/** O objeto (sem o complemento) não pode ser de outro tema; o tema de software pode estar no objeto ou no complemento. */
export const ehSoftware = (objeto: string, complemento = "") =>
  !FORA_DO_TEMA.test(` ${semAcento(semPrefixo(objeto))} `) && TEMA_SOFTWARE.test(` ${semAcento(`${semPrefixo(objeto)} ${complemento}`)} `);

function montar(o: {
  chave: string;
  objeto: string;
  complemento: string;
  orgao: string;
  municipio: string;
  uf: string | null;
  modalidade: string;
  prazo: string | null;
  valor: number | null;
  link: string;
}): EditalEncontrado {
  const objeto = textoLimpo(semPrefixo(o.objeto));
  const titulo = objeto.length > 160 ? `${objeto.slice(0, 157)}…` : objeto;
  const resumo = [objeto, o.complemento && textoLimpo(o.complemento), `Órgão: ${o.orgao}${o.municipio ? ` (${o.municipio}${o.uf ? `/${o.uf}` : ""})` : ""}.`]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 1500);
  return {
    fonte: "pncp",
    chaveFonte: o.chave,
    orgao: o.orgao.slice(0, 200),
    titulo,
    resumo,
    link: o.link,
    pdfUrl: null,
    tipo: "licitacao",
    publico: [],
    uf: o.uf,
    tema: o.modalidade || null,
    prazo: o.prazo,
    // O PNCP usa 0 ou 1 quando o valor é sigiloso ou não se aplica.
    valor: o.valor && o.valor > 1 ? o.valor : null,
    valorRotulo: o.valor && o.valor > 1 ? "valor estimado da contratação" : null,
  };
}

/** Converte uma contratação da API de consulta; null se não for de software ou se o prazo já passou. */
export function converterContratacao(c: ContratacaoPncp, agora = new Date()): EditalEncontrado | null {
  const cnpj = c.orgaoEntidade?.cnpj;
  if (!c.numeroControlePNCP || !c.objetoCompra || !cnpj || !c.anoCompra || !c.sequencialCompra) return null;
  if (!ehSoftware(c.objetoCompra, c.informacaoComplementar ?? "")) return null;
  const prazo = comFuso(c.dataEncerramentoProposta);
  if (prazo && Date.parse(prazo) < agora.getTime()) return null;
  return montar({
    chave: c.numeroControlePNCP,
    objeto: c.objetoCompra,
    complemento: c.informacaoComplementar ?? "",
    orgao: c.orgaoEntidade?.razaoSocial ?? "Órgão público",
    municipio: c.unidadeOrgao?.municipioNome ?? "",
    uf: c.unidadeOrgao?.ufSigla ?? null,
    modalidade: c.modalidadeNome ?? "",
    prazo,
    valor: c.valorTotalEstimado ?? null,
    link: linkEdital(cnpj, c.anoCompra, c.sequencialCompra),
  });
}

/** Converte um item da busca do portal; null se cancelado, sem software ou vencido. */
export function converterBusca(i: ItemBuscaPncp, agora = new Date()): EditalEncontrado | null {
  if (!i.numero_controle_pncp || !i.description || !i.orgao_cnpj || !i.ano || !i.numero_sequencial || i.cancelado) return null;
  if (!ehSoftware(i.description)) return null;
  // Na busca, o fim do recebimento de propostas vem em data_fim_vigencia.
  const prazo = comFuso(i.data_fim_vigencia);
  if (prazo && Date.parse(prazo) < agora.getTime()) return null;
  return montar({
    chave: i.numero_controle_pncp,
    objeto: i.description,
    complemento: "",
    orgao: i.orgao_nome ?? "Órgão público",
    municipio: i.municipio_nome ?? "",
    uf: i.uf ?? null,
    modalidade: i.modalidade_licitacao_nome ?? "",
    prazo,
    valor: i.valor_total_estimado ?? null,
    link: linkEdital(i.orgao_cnpj, i.ano, i.numero_sequencial),
  });
}

async function pedirJson<T>(url: string, fetcher: typeof fetch): Promise<T> {
  let ultimo: unknown;
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      const r = await fetcher(url, { headers: CABECALHOS, signal: AbortSignal.timeout(20_000), cache: "no-store" });
      if (r.status === 204) return {} as T;
      if (!r.ok) throw new Error(`PNCP respondeu ${r.status}.`);
      return (await r.json()) as T;
    } catch (e) {
      ultimo = e;
      await new Promise((ok) => setTimeout(ok, 800 * (tentativa + 1)));
    }
  }
  throw ultimo instanceof Error ? new Error(`PNCP fora do ar: ${ultimo.message}`) : new Error("PNCP fora do ar.");
}

const aaaammdd = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }).replace(/-/g, "");

/** Páginas da API de consulta pedidas ao mesmo tempo (cada uma leva ~20 s no PNCP). */
const PAGINAS_EM_PARALELO = 4;
const MAX_PAGINAS = 20;

type PaginaConsulta = { data?: ContratacaoPncp[]; totalPaginas?: number };

export async function buscarPncp(fetcher: typeof fetch = fetch, uf = "ES"): Promise<EditalEncontrado[]> {
  const agora = new Date();
  const ate = new Date(agora.getTime() + 180 * 86_400_000);
  const saida = new Map<string, EditalEncontrado>();
  const pagina = (n: number) =>
    pedirJson<PaginaConsulta>(`${BASE}/api/consulta/v1/contratacoes/proposta?dataFinal=${aaaammdd(ate)}&uf=${uf}&pagina=${n}&tamanhoPagina=50`, fetcher);
  const guardar = (j: PaginaConsulta) => {
    for (const c of j.data ?? []) {
      const e = converterContratacao(c, agora);
      if (e) saida.set(e.chaveFonte, e);
    }
  };

  // 1) Todas as contratações abertas do estado: a primeira página diz quantas são; as outras vão em grupos.
  //    Uma página que falha derruba a leitura inteira (senão o radar fecharia editais que só não foram lidos).
  const primeira = await pagina(1);
  guardar(primeira);
  const total = Math.min(primeira.totalPaginas ?? 1, MAX_PAGINAS);
  for (let n = 2; n <= total; n += PAGINAS_EM_PARALELO) {
    const grupo = Array.from({ length: Math.min(PAGINAS_EM_PARALELO, total - n + 1) }, (_, k) => pagina(n + k));
    (await Promise.all(grupo)).forEach(guardar);
  }

  // 2) Busca nacional com termos específicos (uma página de 50 por termo). Falha aqui não perde o resultado do estado.
  const buscas = await Promise.allSettled(
    TERMOS_BRASIL.map((termo) =>
      pedirJson<{ items?: ItemBuscaPncp[] }>(
        `${BASE}/api/search/?q=${encodeURIComponent(`"${termo}"`)}&tipos_documento=edital&ordenacao=-data&pagina=1&tam_pagina=50&status=recebendo_proposta`,
        fetcher,
      ),
    ),
  );
  for (const b of buscas) {
    if (b.status !== "fulfilled") continue;
    for (const i of b.value.items ?? []) {
      const e = converterBusca(i, agora);
      if (e && !saida.has(e.chaveFonte)) saida.set(e.chaveFonte, e);
    }
  }
  return [...saida.values()];
}

/** Link do PDF do edital de uma contratação (lista de arquivos do PNCP), para a análise. */
export async function pdfDoPncp(link: string, fetcher: typeof fetch = fetch): Promise<string | null> {
  const m = link.match(/\/app\/editais\/(\d{14})\/(\d{4})\/(\d+)/);
  if (!m) return null;
  const arquivos = await pedirJson<{ url?: string; titulo?: string; tipoDocumentoNome?: string; statusAtivo?: boolean }[]>(
    `${BASE}/api/pncp/v1/orgaos/${m[1]}/compras/${m[2]}/${m[3]}/arquivos`,
    fetcher,
  );
  const ativos = (Array.isArray(arquivos) ? arquivos : []).filter((a) => a.url && a.statusAtivo !== false);
  const edital = ativos.find((a) => /edital/i.test(a.tipoDocumentoNome ?? "") && /\.pdf/i.test(a.titulo ?? "")) ?? ativos.find((a) => /edital/i.test(a.tipoDocumentoNome ?? "")) ?? ativos[0];
  return edital?.url ?? null;
}
