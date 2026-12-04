import { describe, expect, it } from "vitest";
import {
  chaveSugestao,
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
