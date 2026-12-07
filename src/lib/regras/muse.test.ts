import { describe, expect, it } from "vitest";
import {
  avisoRelatorioMuse,
  chaveSugestao,
  contarPrioridades,
  itensUrgentes,
  serieMetricas,
  textoVariacao,
  variacaoMetrica,
  contarPorCategoria,
  escolherEdicao,
  esquemaAprovarPost,
  esquemaEdicao,
  nomeCategoriaEmail,
  nomeMetrica,
  ordenarItens,
  ordenarRelatorios,
  resumoPosts,
  sugestoesAbertas,
  tiposFaltando,
  valorMetrica,
  type EdicaoMuse,
  type ItemMuse,
  type RelatorioMuse,
} from "./muse";

const item = (titulo: string, prioridade: ItemMuse["prioridade"]): ItemMuse => ({
  titulo, prioridade, categoria: null, resumo: null, link: null, quando: null, status: null, rascunho: null, metricas: null,
});

describe("muse", () => {
  it("dá nome pt-BR às métricas padrão e um nome legível às demais", () => {
    expect(nomeMetrica("custo_por_resultado")).toBe("Custo por resultado");
    expect(nomeMetrica("visitas_loja")).toBe("Visitas loja");
  });

  it("formata gastos em reais, CTR em porcentagem e o resto como número", () => {
    expect(valorMetrica("gasto", 18.4).replace(/\s/g, " ")).toBe("R$ 18,40");
    expect(valorMetrica("ctr", 1.8)).toBe("1,8%");
    expect(valorMetrica("alcance", 1520)).toBe("1.520");
  });

  it("ordena itens por prioridade e mantém a ordem da Muse no empate", () => {
    const r = ordenarItens([item("a", null), item("b", "baixa"), item("c", "alta"), item("d", "media"), item("e", "alta")]);
    expect(r.map((i) => i.titulo)).toEqual(["c", "e", "d", "b", "a"]);
  });

  it("ordena relatórios na ordem fixa dos tipos e aponta os que faltam", () => {
    const rel = (tipo: RelatorioMuse["tipo"]) => ({ tipo }) as RelatorioMuse;
    expect(ordenarRelatorios([rel("sugestoes"), rel("email"), rel("redes")]).map((r) => r.tipo)).toEqual(["email", "redes", "sugestoes"]);
    expect(tiposFaltando([rel("email"), rel("redes")])).toEqual(["postagens", "anuncios", "sugestoes"]);
  });

  it("mostra o envio pedido se existir, senão o mais recente", () => {
    const edicoes: EdicaoMuse[] = [
      { data: "2026-12-04", turno: "tarde", total: 5, naoLidos: 5 },
      { data: "2026-12-04", turno: "manha", total: 5, naoLidos: 0 },
    ];
    expect(escolherEdicao(edicoes, { data: "2026-12-04", turno: "manha" })?.turno).toBe("manha");
    expect(escolherEdicao(edicoes, { data: "2026-01-01", turno: "manha" })?.turno).toBe("tarde");
    expect(escolherEdicao(edicoes, {})?.turno).toBe("tarde");
    expect(escolherEdicao([], {})).toBeNull();
  });

  it("lista as sugestões abertas, com a rede vinda da categoria, sem as já decididas", () => {
    const sug = {
      id: "7", data: "2026-12-04", turno: "manha", tipo: "sugestoes", resumo: "", metricas: {}, lido: false, lidoPor: null, atualizadoEm: "",
      itens: [{ ...item("Post A", "baixa"), categoria: "Instagram" }, { ...item("Post B", "alta"), categoria: "tiktok" }, item("Post C", null)],
    } as RelatorioMuse;
    const outro = { ...sug, id: "8", tipo: "email" } as RelatorioMuse;
    const abertas = sugestoesAbertas([sug, outro], new Set([chaveSugestao("7", "Post C")]));
    expect(abertas.map((s) => [s.item.titulo, s.rede])).toEqual([["Post B", null], ["Post A", "instagram"]]);
    expect(abertas[0]!.chave).toBe("7:Post B");
  });

  it("valida a aprovação de post: campos obrigatórios, link https e opcionais vazios", () => {
    const base = { rede: "instagram", destino: "@gtm", texto: "Olá", data: "2026-12-05", turno: "tarde" };
    expect(esquemaAprovarPost.safeParse({ ...base, midiaUrl: "", tipoMidia: "", sugestao: "" }).success).toBe(true);
    expect(esquemaAprovarPost.safeParse({ ...base, midiaUrl: "http://x.test/a.png" }).success).toBe(false);
    expect(esquemaAprovarPost.safeParse({ ...base, texto: "   " }).success).toBe(false);
    expect(esquemaAprovarPost.safeParse({ ...base, rede: "tiktok" }).success).toBe(false);
  });

  it("conta e-mails por categoria, tratando as desconhecidas como outro", () => {
    const itens = [{ categoria: "cliente" }, { categoria: "Edital" }, { categoria: "cliente" }, { categoria: "spam" }, { categoria: null }];
    expect(contarPorCategoria(itens)).toEqual([
      { categoria: "cliente", total: 2 },
      { categoria: "edital", total: 1 },
      { categoria: "outro", total: 2 },
    ]);
    expect(nomeCategoriaEmail("cobranca")).toBe("Cobrança");
  });

  it("resume os posts por situação", () => {
    expect(resumoPosts([{ status: "pending" }, { status: "published" }, { status: "published" }, { status: "failed" }])).toEqual({ naFila: 1, publicados: 2, falhas: 1 });
  });

  it("valida o envio a marcar como lido", () => {
    expect(esquemaEdicao.safeParse({ data: "2026-12-04", turno: "manha" }).success).toBe(true);
    expect(esquemaEdicao.safeParse({ data: "04/12/2026", turno: "manha" }).success).toBe(false);
    expect(esquemaEdicao.safeParse({ data: "2026-12-04", turno: "noite" }).success).toBe(false);
  });
});

describe("muse — painel visual", () => {
  const rel = (data: string, turno: "manha" | "tarde", metricas: Record<string, number>) => ({ data, turno, metricas });

  it("serieMetricas ordena do mais antigo ao atual, corta no envio escolhido e ignora vazios", () => {
    const s = serieMetricas(
      [rel("2026-12-03", "tarde", { alcance: 900 }), rel("2026-12-04", "manha", { alcance: 1200 }), rel("2026-12-03", "manha", { alcance: 700 }), rel("2026-12-04", "tarde", { alcance: 1500 }), rel("2026-12-02", "tarde", {})],
      { data: "2026-12-04", turno: "manha" },
    );
    expect(s.map((p) => p.metricas.alcance)).toEqual([700, 900, 1200]);
    expect(s[0]!.rotulo).toBe("03/12 manhã");
  });

  it("serieMetricas respeita o limite de envios", () => {
    const lista = Array.from({ length: 6 }, (_, i) => rel(`2026-12-0${i + 1}`, "manha", { alcance: i }));
    expect(serieMetricas(lista, { data: "2026-12-06", turno: "manha" }, 3).map((p) => p.metricas.alcance)).toEqual([3, 4, 5]);
  });

  it("variacaoMetrica diz se a mudança é boa, ruim ou neutra", () => {
    expect(variacaoMetrica("alcance", 1200, 1000)).toMatchObject({ pct: 20, sentido: "melhor" });
    expect(variacaoMetrica("cpc", 0.6, 0.5)).toMatchObject({ pct: 20, sentido: "pior" });
    expect(variacaoMetrica("sem_resposta", 1, 3)).toMatchObject({ sentido: "melhor" });
    expect(variacaoMetrica("gasto", 20, 10)).toMatchObject({ sentido: "neutro" });
    expect(variacaoMetrica("alcance", 5, 5)).toMatchObject({ sentido: "igual" });
    expect(variacaoMetrica("alcance", 5, undefined)).toBeNull();
    expect(variacaoMetrica("cliques", 4, 0)).toMatchObject({ pct: null, sentido: "melhor" });
  });

  it("textoVariacao usa porcentagem ou diferença absoluta", () => {
    expect(textoVariacao("alcance", variacaoMetrica("alcance", 1180, 1000)!)).toBe("+18%");
    expect(textoVariacao("cliques", variacaoMetrica("cliques", 4, 0)!)).toBe("+4");
    expect(textoVariacao("gasto", variacaoMetrica("gasto", 10, 12)!)).toBe("−17%");
    expect(textoVariacao("alcance", variacaoMetrica("alcance", 3, 3)!)).toBe("igual");
  });

  it("contarPrioridades e itensUrgentes", () => {
    const it = (prioridade: "alta" | "media" | "baixa" | null, titulo = "x") => ({ titulo, categoria: null, prioridade, resumo: null, link: null, quando: null, status: null, rascunho: null, metricas: null });
    expect(contarPrioridades([it("alta"), it("alta"), it("baixa"), it(null)])).toEqual({ alta: 2, media: 0, baixa: 1, sem: 1 });
    const base = { id: "1", data: "2026-12-04", turno: "manha" as const, resumo: "", metricas: {}, lido: false, lidoPor: null, atualizadoEm: "" };
    const u = itensUrgentes([
      { ...base, tipo: "anuncios", itens: [it("alta", "campanha")] },
      { ...base, tipo: "email", itens: [it("media"), it("alta", "orçamento")] },
    ]);
    expect(u.map((x) => `${x.tipo}:${x.item.titulo}`)).toEqual(["email:orçamento", "anuncios:campanha"]);
  });
});

describe("muse — notificação do relatório", () => {
  it("e-mail com itens urgentes: destaca a contagem e abre a tela de E-mail", () => {
    const a = avisoRelatorioMuse({ tipo: "email", turno: "manha", resumo: "3 e-mails de clientes.", itens: [item("a", "alta"), item("b", "alta"), item("c", "baixa")] });
    expect(a).toEqual({ titulo: "Muse · E-mail (manhã)", texto: "2 itens urgentes. 3 e-mails de clientes.", url: "/email", tag: "muse-email" });
  });

  it("sugestões: conta as sugestões de post e abre Posts", () => {
    const a = avisoRelatorioMuse({ tipo: "sugestoes", turno: "tarde", resumo: "Ideias da semana.", itens: [item("a", null)] });
    expect(a.titulo).toBe("Muse · Sugestões (tarde)");
    expect(a.texto).toBe("1 sugestão de post para aprovar. Ideias da semana.");
    expect(a.url).toBe("/posts");
  });

  it("sem urgência: só o resumo, abre a seção do tipo na tela da Muse", () => {
    const a = avisoRelatorioMuse({ tipo: "redes", turno: "manha", resumo: "Alcance  estável\n no dia.", itens: [] });
    expect(a.texto).toBe("Alcance estável no dia.");
    expect(a.url).toBe("/muse#redes");
    expect(a.tag).toBe("muse-redes");
  });

  it("resumo longo é cortado em 180 caracteres", () => {
    const a = avisoRelatorioMuse({ tipo: "anuncios", turno: "tarde", resumo: "x".repeat(400), itens: [] });
    expect(a.texto).toHaveLength(180);
    expect(a.texto.endsWith("…")).toBe(true);
  });
});
