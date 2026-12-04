import { describe, expect, it } from "vitest";
import { escolherEdicao, esquemaEdicao, nomeMetrica, ordenarItens, ordenarRelatorios, tiposFaltando, valorMetrica, type EdicaoMuse, type ItemMuse, type RelatorioMuse } from "./muse";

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

  it("valida o envio a marcar como lido", () => {
    expect(esquemaEdicao.safeParse({ data: "2026-12-04", turno: "manha" }).success).toBe(true);
    expect(esquemaEdicao.safeParse({ data: "04/12/2026", turno: "manha" }).success).toBe(false);
    expect(esquemaEdicao.safeParse({ data: "2026-12-04", turno: "noite" }).success).toBe(false);
  });
});
