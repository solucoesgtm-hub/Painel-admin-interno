// FINEP: lê as chamadas públicas pelo endereço de dados aberto do portal (o mesmo que a página
// https://www.finep.gov.br/oportunidades usa), filtrando as que estão com situação "aberta".
import { lerValor, textoLimpo, type EditalEncontrado, type PublicoEdital, type TipoEdital } from "@/lib/regras/radar-editais";

const BASE = "https://www.finep.gov.br";
const ENDERECO = `${BASE}/o/c/chamadapublicas?filter=${encodeURIComponent("situacao eq 'aberta'")}&sort=dataDePublicacao:desc&pageSize=200&page=`;

type Opcao = { key?: string; name?: string } | null | undefined;
export type ChamadaFinep = {
  id: number;
  titulo?: string;
  descricao?: string;
  descricaoRawText?: string;
  situacao?: Opcao;
  publicoAlvo?: { key?: string }[];
  tipoDeOportunidade?: Opcao;
  regiao?: Opcao;
  temaPrincipal?: Opcao;
  prazoProposto?: string | null;
  dataDePublicacao?: string | null;
};

/** Sem prazo publicado, uma chamada com mais de 18 meses é tratada como antiga (a FINEP deixa algumas como "aberta"). */
const MESES_SEM_PRAZO = 18;

/**
 * Códigos de público-alvo da FINEP. "empresa1" a "empresa5" são as faixas de porte do filtro do portal,
 * da menor para a maior; tratamos 1 como micro e 2 como pequena (a conferir em cada edital).
 */
const PUBLICO: Record<string, PublicoEdital> = {
  startup: "startup",
  nascente: "startup",
  empresa1: "micro",
  empresa2: "pequena",
  empresa3: "media",
  empresa4: "grande",
  empresa5: "grande",
  ict: "ict",
  cooperativa: "cooperativa",
  fundos: "fundos",
  produtorRural: "pessoa_fisica",
};

function tipoFinep(c: ChamadaFinep, texto: string): TipoEdital {
  const t = `${c.titulo ?? ""} ${texto}`.toLowerCase();
  if (/\bfip\b|startups? inovadoras|capital semente|investimento em startups|acelera/.test(t)) return "investimento";
  switch (c.tipoDeOportunidade?.key) {
    case "naoReembolsavel":
      return "subvencao";
    case "reembolsavel":
      return "credito";
    case "investimento":
      return "investimento";
    case "apoioInstitucional":
      return "premio";
    default:
      return /pr[êe]mio/.test(t) ? "premio" : "outro";
  }
}

/** Região da FINEP: nacional e Sudeste valem para a GTM (ES); as outras regiões ficam com o nome. */
const REGIAO_UF: Record<string, string> = { todoBrasil: "BR", sudeste: "BR" };

export function converterFinep(c: ChamadaFinep, agora = new Date()): EditalEncontrado | null {
  if (!c?.id || !c.titulo?.trim()) return null;
  if (c.situacao?.key && c.situacao.key !== "aberta") return null;
  // Prazo vencido há mais de um dia: já encerrou, mesmo marcada como aberta.
  if (c.prazoProposto && Date.parse(c.prazoProposto) < agora.getTime() - 86_400_000) return null;
  if (!c.prazoProposto && c.dataDePublicacao) {
    const limite = new Date(agora);
    limite.setMonth(limite.getMonth() - MESES_SEM_PRAZO);
    if (Date.parse(c.dataDePublicacao) < limite.getTime()) return null;
  }
  const texto = c.descricaoRawText?.trim() || textoLimpo(c.descricao ?? "");
  const pdf = (c.descricao ?? "").match(/https?:\/\/[^\s"'<>]+\.pdf/i)?.[0] ?? null;
  const valor = lerValor(texto);
  const publico = [...new Set((c.publicoAlvo ?? []).map((p) => PUBLICO[p.key ?? ""]).filter((p): p is PublicoEdital => !!p))];
  const regiao = c.regiao?.key ?? "";
  return {
    fonte: "finep",
    chaveFonte: String(c.id),
    orgao: "FINEP",
    titulo: textoLimpo(c.titulo),
    resumo: texto.slice(0, 1500),
    link: `${BASE}/oportunidades`,
    pdfUrl: pdf,
    tipo: tipoFinep(c, texto),
    publico,
    uf: regiao ? (REGIAO_UF[regiao] ?? c.regiao?.name ?? null) : "BR",
    tema: c.temaPrincipal?.name?.trim() || null,
    prazo: c.prazoProposto ?? null,
    valor: valor?.valor ?? null,
    valorRotulo: valor?.rotulo ?? null,
  };
}

/** Busca todas as chamadas abertas (no máximo 5 páginas de 200). */
export async function buscarFinep(fetcher: typeof fetch = fetch): Promise<EditalEncontrado[]> {
  const saida: EditalEncontrado[] = [];
  for (let pagina = 1; pagina <= 5; pagina++) {
    const r = await fetcher(ENDERECO + pagina, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(25_000), cache: "no-store" });
    if (!r.ok) throw new Error(`FINEP respondeu ${r.status}.`);
    const j = (await r.json()) as { items?: ChamadaFinep[]; lastPage?: number };
    for (const c of j.items ?? []) {
      const e = converterFinep(c);
      if (e) saida.push(e);
    }
    if (!j.lastPage || pagina >= j.lastPage) break;
  }
  return saida;
}
