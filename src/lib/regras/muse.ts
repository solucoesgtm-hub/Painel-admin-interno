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

export const metricaEmReais = (chave: string) => METRICAS_EM_REAIS.has(chave);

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

/* ---------------- E-mail (análise prévia da caixa feita pela Muse) ---------------- */
export const CATEGORIAS_EMAIL = ["cliente", "lead", "edital", "cobranca", "fornecedor", "outro"] as const;
const NOME_CATEGORIA_EMAIL: Record<string, string> = {
  cliente: "Cliente",
  lead: "Lead",
  edital: "Edital",
  cobranca: "Cobrança",
  fornecedor: "Fornecedor",
  outro: "Outro",
};
export const nomeCategoriaEmail = (c: string) => NOME_CATEGORIA_EMAIL[c.trim().toLowerCase()] ?? c;

/** Quantos itens há em cada categoria, na ordem fixa; categorias desconhecidas contam como "outro". */
export function contarPorCategoria(itens: Pick<ItemMuse, "categoria">[]): { categoria: string; total: number }[] {
  const conta = new Map<string, number>();
  for (const i of itens) conta.set(categoriaEmail(i), (conta.get(categoriaEmail(i)) ?? 0) + 1);
  return CATEGORIAS_EMAIL.filter((c) => conta.has(c)).map((c) => ({ categoria: c, total: conta.get(c)! }));
}

/** Mesma regra do contador: categoria desconhecida ou vazia é "outro". */
export const categoriaEmail = (i: Pick<ItemMuse, "categoria">) =>
  (CATEGORIAS_EMAIL as readonly string[]).includes(i.categoria?.trim().toLowerCase() ?? "") ? i.categoria!.trim().toLowerCase() : "outro";

/* ---------------- Posts (a Muse sugere, um sócio aprova, a Muse publica) ---------------- */
export const PERFIL_POSTS = "gtm";
export const REDES_POST = ["instagram", "facebook"] as const;
export const TIPOS_MIDIA = ["imagem", "video", "carrossel"] as const;
export type RedePost = (typeof REDES_POST)[number];
export type SituacaoPost = "pending" | "published" | "failed";
export const NOME_REDE: Record<RedePost, string> = { instagram: "Instagram", facebook: "Facebook" };
export const NOME_TIPO_MIDIA: Record<(typeof TIPOS_MIDIA)[number], string> = { imagem: "Imagem", video: "Vídeo", carrossel: "Carrossel" };
export const NOME_SITUACAO_POST: Record<SituacaoPost, string> = { pending: "Na fila", published: "Publicado", failed: "Falhou" };

export type Post = {
  id: string;
  rede: string;
  destino: string;
  texto: string;
  midiaUrl: string | null;
  tipoMidia: string | null;
  turno: TurnoMuse | null;
  data: string | null;
  status: SituacaoPost;
  postUrl: string | null;
  publicadoEm: string | null;
  erro: string | null;
  criadoEm: string;
};

/** Uma sugestão de post da Muse: um item de um relatório do tipo "sugestoes". */
export type SugestaoPost = {
  chave: string;
  relatorioId: string;
  data: string;
  turno: TurnoMuse;
  item: ItemMuse;
  rede: RedePost | null;
};

/** Identifica a sugestão entre reenvios: o relatório mantém o id e o título identifica o item. */
export const chaveSugestao = (relatorioId: string, titulo: string) => `${relatorioId}:${titulo}`.slice(0, 400);

/** A rede vem na categoria do item ("instagram" ou "facebook"); qualquer outra coisa fica em aberto. */
export function redeDaSugestao(item: Pick<ItemMuse, "categoria">): RedePost | null {
  const c = item.categoria?.trim().toLowerCase();
  return (REDES_POST as readonly string[]).includes(c ?? "") ? (c as RedePost) : null;
}

/** Sugestões dos relatórios, sem as que já foram aprovadas ou descartadas. */
export function sugestoesAbertas(relatorios: RelatorioMuse[], decididas: Set<string>): SugestaoPost[] {
  return relatorios
    .filter((r) => r.tipo === "sugestoes")
    .flatMap((r) => ordenarItens(r.itens).map((item) => ({ chave: chaveSugestao(r.id, item.titulo), relatorioId: r.id, data: r.data, turno: r.turno, item, rede: redeDaSugestao(item) })))
    .filter((s) => !decididas.has(s.chave));
}

const opcional = <T extends z.ZodTypeAny>(e: T) => z.preprocess((v) => (v === "" || v == null ? undefined : v), e.optional());

export const esquemaAprovarPost = z.object({
  sugestao: opcional(z.string().max(400)),
  rede: z.enum(REDES_POST, { message: "Escolha a rede." }),
  destino: z.string().trim().min(1, "Informe onde publicar.").max(120, "Use até 120 caracteres."),
  texto: z.string().trim().min(1, "Escreva o texto do post.").max(3000, "Use até 3.000 caracteres."),
  midiaUrl: opcional(z.string().trim().regex(/^https:\/\/\S+$/, "O link da mídia precisa começar com https://").max(1000)),
  tipoMidia: opcional(z.enum(TIPOS_MIDIA)),
  data: z.string().regex(DATA_RE, "Escolha a data."),
  turno: z.enum(TURNOS_MUSE, { message: "Escolha o turno." }),
});
export type DadosAprovarPost = z.infer<typeof esquemaAprovarPost>;

export const esquemaDescartar = z.object({ sugestao: z.string().min(1).max(400), titulo: z.string().min(1).max(300) });

/** Contagem para os números do topo da tela de posts. */
export function resumoPosts(posts: Pick<Post, "status">[]) {
  return {
    naFila: posts.filter((p) => p.status === "pending").length,
    publicados: posts.filter((p) => p.status === "published").length,
    falhas: posts.filter((p) => p.status === "failed").length,
  };
}

/* ---------------- Painel visual: tendências, variação e prioridades ---------------- */
const ORDEM_TURNO: Record<TurnoMuse, number> = { manha: 0, tarde: 1 };
const chaveEnvio = (e: { data: string; turno: TurnoMuse }) => `${e.data}-${ORDEM_TURNO[e.turno]}`;
const NOME_TURNO_CURTO: Record<TurnoMuse, string> = { manha: "manhã", tarde: "tarde" };

export type PontoSerie = { rotulo: string; data: string; turno: TurnoMuse; metricas: Record<string, number> };

/**
 * Métricas de um tipo ao longo dos envios até o atual (do mais antigo para o mais novo),
 * no máximo `limite` envios. Serve para o minigráfico e para a comparação com o envio anterior.
 */
export function serieMetricas(
  relatorios: Pick<RelatorioMuse, "data" | "turno" | "metricas">[],
  ate: { data: string; turno: TurnoMuse },
  limite = 10,
): PontoSerie[] {
  const fim = chaveEnvio(ate);
  return relatorios
    .filter((r) => chaveEnvio(r) <= fim && Object.keys(r.metricas).length > 0)
    .sort((a, b) => chaveEnvio(a).localeCompare(chaveEnvio(b)))
    .slice(-limite)
    .map((r) => ({ rotulo: `${r.data.slice(8, 10)}/${r.data.slice(5, 7)} ${NOME_TURNO_CURTO[r.turno]}`, data: r.data, turno: r.turno, metricas: r.metricas }));
}

/** Métricas em que cair é bom (custos, pendências e falhas). */
const MENOR_MELHOR = new Set(["cpc", "cpm", "custo_por_resultado", "sem_resposta", "falhas"]);
/** Métricas que só informam volume: subir ou cair não é bom nem ruim por si. */
const NEUTRAS = new Set(["gasto", "verba_diaria", "recebidos", "agendados", "clientes", "editais"]);

export type Variacao = { anterior: number; diferenca: number; pct: number | null; sentido: "melhor" | "pior" | "neutro" | "igual" };

/** Compara o valor atual com o do envio anterior; null quando não há anterior. */
export function variacaoMetrica(chave: string, atual: number, anterior: number | undefined): Variacao | null {
  if (anterior === undefined || !Number.isFinite(anterior)) return null;
  const diferenca = atual - anterior;
  const pct = anterior === 0 ? null : Math.round((diferenca / Math.abs(anterior)) * 100);
  if (diferenca === 0) return { anterior, diferenca, pct: 0, sentido: "igual" };
  if (NEUTRAS.has(chave)) return { anterior, diferenca, pct, sentido: "neutro" };
  const subiuBom = !MENOR_MELHOR.has(chave);
  return { anterior, diferenca, pct, sentido: diferenca > 0 === subiuBom ? "melhor" : "pior" };
}

/** Texto curto da variação: "+18%", "−3" (quando o anterior era zero) ou "igual". */
export function textoVariacao(chave: string, v: Variacao): string {
  if (v.sentido === "igual") return "igual";
  const sinal = v.diferenca > 0 ? "+" : "−";
  if (v.pct !== null) return `${sinal}${Math.abs(v.pct).toLocaleString("pt-BR")}%`;
  return `${sinal}${valorMetrica(chave, Math.abs(v.diferenca))}`;
}

export function contarPrioridades(itens: Pick<ItemMuse, "prioridade">[]) {
  const c = { alta: 0, media: 0, baixa: 0, sem: 0 };
  for (const i of itens) c[i.prioridade ?? "sem"]++;
  return c;
}

/** Itens de prioridade alta de todos os relatórios do envio, na ordem dos tipos. */
export function itensUrgentes(relatorios: RelatorioMuse[]): { tipo: TipoMuse; item: ItemMuse }[] {
  return ordenarRelatorios(relatorios).flatMap((r) => r.itens.filter((i) => i.prioridade === "alta").map((item) => ({ tipo: r.tipo, item })));
}

/* ---------------- Notificação quando um relatório chega ---------------- */

/** Tela que abre ao tocar na notificação de cada tipo de relatório. */
export const TELA_DO_TIPO: Record<TipoMuse, string> = {
  email: "/email",
  postagens: "/muse#postagens",
  redes: "/muse#redes",
  anuncios: "/muse#anuncios",
  sugestoes: "/posts",
};

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Aviso enviado aos sócios quando a Muse manda um relatório. A etiqueta (tag) é uma por tipo:
 * se a Muse reenviar o mesmo relatório, a notificação nova substitui a anterior no aparelho.
 */
export function avisoRelatorioMuse(r: { tipo: TipoMuse; turno: TurnoMuse; resumo: string; itens: Pick<ItemMuse, "prioridade">[] }): {
  titulo: string;
  texto: string;
  url: string;
  tag: string;
} {
  const urgentes = r.itens.filter((i) => i.prioridade === "alta").length;
  const destaque =
    r.tipo === "sugestoes" && r.itens.length
      ? `${plural(r.itens.length, "sugestão de post", "sugestões de post")} para aprovar. `
      : urgentes
        ? `${plural(urgentes, "item urgente", "itens urgentes")}. `
        : "";
  const resumo = r.resumo.replace(/\s+/g, " ").trim();
  const texto = `${destaque}${resumo}`;
  return {
    titulo: `Muse · ${NOME_TIPO[r.tipo]} (${r.turno === "manha" ? "manhã" : "tarde"})`,
    texto: texto.length > 180 ? `${texto.slice(0, 179).trimEnd()}…` : texto,
    url: TELA_DO_TIPO[r.tipo],
    tag: `muse-${r.tipo}`,
  };
}
