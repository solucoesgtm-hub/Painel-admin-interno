// Relatórios da Muse: tipos, nomes em pt-BR e formatação das métricas.
// Os relatórios chegam pela rota /api/muse/relatorios (duas vezes por dia, 9h e 16h).
import { z } from "zod";
import { brl, num } from "@/lib/formato";

export const TURNOS_MUSE = ["manha", "tarde"] as const;
export const TIPOS_MUSE = ["email", "postagens", "redes", "anuncios", "sugestoes"] as const;
export type TurnoMuse = (typeof TURNOS_MUSE)[number];
export type TipoMuse = (typeof TIPOS_MUSE)[number];
export type PrioridadeMuse = "alta" | "media" | "baixa";

export type ItemMuse = {
  titulo: string;
  categoria: string | null;
  prioridade: PrioridadeMuse | null;
  resumo: string | null;
  link: string | null;
  quando: string | null;
  status: string | null;
  rascunho: string | null;
  metricas: Record<string, number> | null;
};

export type RelatorioMuse = {
  id: string;
  data: string;
  turno: TurnoMuse;
  tipo: TipoMuse;
  resumo: string;
  itens: ItemMuse[];
  metricas: Record<string, number>;
  lido: boolean;
  lidoPor: string | null;
  atualizadoEm: string;
};

/** Um envio da Muse: data + turno, com quantos relatórios chegaram e se todos foram lidos. */
export type EdicaoMuse = { data: string; turno: TurnoMuse; total: number; naoLidos: number };

export const NOME_TURNO: Record<TurnoMuse, string> = { manha: "Manhã (9h)", tarde: "Tarde (16h)" };
export const NOME_TIPO: Record<TipoMuse, string> = {
  email: "E-mail",
  postagens: "Postagens",
  redes: "Redes sociais",
  anuncios: "Anúncios",
  sugestoes: "Sugestões",
};
export const NOME_PRIORIDADE: Record<PrioridadeMuse, string> = { alta: "Alta", media: "Média", baixa: "Baixa" };

const NOME_METRICA: Record<string, string> = {
  alcance: "Alcance",
  impressoes: "Impressões",
  curtidas: "Curtidas",
  comentarios: "Comentários",
  compartilhamentos: "Compartilhamentos",
  salvamentos: "Salvamentos",
  visitas_perfil: "Visitas ao perfil",
  seguidores_novos: "Novos seguidores",
  seguidores_total: "Seguidores",
  gasto: "Gasto",
  cliques: "Cliques",
  ctr: "CTR",
  cpc: "CPC",
  cpm: "CPM",
  resultados: "Resultados",
  custo_por_resultado: "Custo por resultado",
  verba_diaria: "Verba diária",
  recebidos: "Recebidos",
  sem_resposta: "Sem resposta",
  clientes: "De clientes",
  editais: "De editais",
  agendados: "Agendados",
  publicados: "Publicados",
  falhas: "Falhas",
};
const METRICAS_EM_REAIS = new Set(["gasto", "cpc", "cpm", "custo_por_resultado", "verba_diaria"]);

/** Nome da métrica em pt-BR; nomes fora da lista padrão viram "Nome com espaços". */
export function nomeMetrica(chave: string): string {
  const conhecido = NOME_METRICA[chave];
  if (conhecido) return conhecido;
  const s = chave.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Valor da métrica no padrão do Hub: reais para gastos, "1,8%" para CTR, número nos demais. */
export function valorMetrica(chave: string, valor: number): string {
  if (METRICAS_EM_REAIS.has(chave)) return brl(valor);
  if (chave === "ctr") return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  return num(valor);
}

const PESO_PRIORIDADE: Record<PrioridadeMuse, number> = { alta: 0, media: 1, baixa: 2 };

/** Alta primeiro, depois média, baixa e sem prioridade; mantém a ordem da Muse no empate. */
export function ordenarItens(itens: ItemMuse[]): ItemMuse[] {
  return itens
    .map((item, i) => ({ item, i }))
    .sort((a, b) => (a.item.prioridade ? PESO_PRIORIDADE[a.item.prioridade] : 3) - (b.item.prioridade ? PESO_PRIORIDADE[b.item.prioridade] : 3) || a.i - b.i)
    .map((x) => x.item);
}

/** Relatórios na ordem fixa dos tipos (e-mail, postagens, redes, anúncios, sugestões). */
export function ordenarRelatorios(relatorios: RelatorioMuse[]): RelatorioMuse[] {
  return [...relatorios].sort((a, b) => TIPOS_MUSE.indexOf(a.tipo) - TIPOS_MUSE.indexOf(b.tipo));
}

const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;
export const esquemaEdicao = z.object({
  data: z.string().regex(DATA_RE, "Data inválida."),
  turno: z.enum(TURNOS_MUSE),
});

/**
 * Qual envio mostrar: o pedido na URL, se existir na lista; senão o mais recente.
 * A lista vem do mais novo para o mais antigo.
 */
export function escolherEdicao(edicoes: EdicaoMuse[], pedido: { data?: string; turno?: string }): EdicaoMuse | null {
  const achado = edicoes.find((e) => e.data === pedido.data && e.turno === pedido.turno);
  return achado ?? edicoes[0] ?? null;
}

/** Tipos que a Muse deveria ter enviado e não chegaram nesse turno. */
export function tiposFaltando(relatorios: Pick<RelatorioMuse, "tipo">[]): TipoMuse[] {
  const recebidos = new Set(relatorios.map((r) => r.tipo));
  return TIPOS_MUSE.filter((t) => !recebidos.has(t));
}
