// Acompanhamento depois da inscrição. Dados fictícios.
import { describe, expect, it } from "vitest";
import { datasDoResultado, esquemaResultado, motivosDeReprovacao, podeMudar, registrarEtapa, RESULTADO_VAZIO, resumoResultados } from "./acompanhamento-edital";
import { datasParaAgenda } from "./analise-edital";
import type { EditalRadar, SituacaoEdital, TipoEdital } from "./radar-editais";

const AGORA = new Date("2026-12-04T12:00:00-03:00");

describe("caminho das situações", () => {
  it("segue o caminho e permite voltar uma etapa", () => {
    expect(podeMudar("inscrever", "enviado")).toBe(true);
    expect(podeMudar("enviado", "avaliacao")).toBe(true);
    expect(podeMudar("avaliacao", "aprovado")).toBe(true);
    expect(podeMudar("aprovado", "contratado")).toBe(true);
    expect(podeMudar("contratado", "aprovado")).toBe(true); // voltar
    expect(podeMudar("reprovado", "avaliacao")).toBe(true); // voltar
    expect(podeMudar("nova", "contratado")).toBe(false);
    expect(podeMudar("enviado", "inscrever")).toBe(true);
    expect(podeMudar("enviado", "nova")).toBe(false);
    expect(podeMudar("descartado", "nova")).toBe(true);
  });

  it("guarda o caminho com quem mudou e quando", () => {
    const a = registrarEtapa(undefined, "inscrever", "s1", new Date("2026-12-01T10:00:00Z"));
    const b = registrarEtapa(a, "enviado", "s2", new Date("2026-12-03T10:00:00Z"));
    expect(b).toEqual([
      { situacao: "inscrever", em: "2026-12-01T10:00:00.000Z", por: "s1" },
      { situacao: "enviado", em: "2026-12-03T10:00:00.000Z", por: "s2" },
    ]);
  });
});

describe("resultado", () => {
  it("aceita valores em reais com vírgula e datas vazias", () => {
    const r = esquemaResultado.parse({
      id: "demo-ed-1", valorPedido: "80.000,00", valorAprovado: "72500,5", nota: "8,4", motivo: "", observacoes: "",
      dataResultado: "2027-01-15", prazoRecurso: "", dataAssinatura: "",
    });
    expect(r).toMatchObject({ valorPedido: 80000, valorAprovado: 72500.5, dataResultado: "2027-01-15", prazoRecurso: null });
    expect(esquemaResultado.safeParse({ ...r, id: "demo-ed-1", valorPedido: "abc" }).success).toBe(false);
  });

  it("datas do resultado vão para a Agenda junto com o prazo", () => {
    const resultado = { ...RESULTADO_VAZIO, dataResultado: "2027-01-15", prazoRecurso: "2027-01-20" };
    expect(datasDoResultado(resultado).map((d) => d.etapa)).toEqual(["Resultado", "Prazo de recurso"]);
    const d = datasParaAgenda({ titulo: "Edital fictício", prazo: null, resultado }, null, AGORA);
    expect(d.map((x) => [x.data, x.titulo, x.origem])).toEqual([
      ["2027-01-15", "Resultado — Edital fictício", "acompanhamento"],
      ["2027-01-20", "Prazo de recurso — Edital fictício", "acompanhamento"],
    ]);
  });
});

describe("resumo de resultados", () => {
  const e = (situacao: SituacaoEdital, tipo: TipoEdital = "subvencao", valorAprovado: number | null = null, extra: Partial<EditalRadar> = {}) =>
    ({ id: `e-${Math.random()}`, titulo: "Edital fictício", situacao, tipo, situacaoEm: null, resultado: { ...RESULTADO_VAZIO, valorAprovado }, ...extra }) as EditalRadar;

  it("conta enviados, em andamento, ganhos, perdidos, taxa e valor ganho por grupo", () => {
    const lista = [
      e("nova"), e("inscrever"),
      e("enviado"), e("avaliacao"),
      e("aprovado", "subvencao", 80000),
      e("contratado", "licitacao", 60000),
      e("reprovado"), e("reprovado", "licitacao"),
    ];
    const r = resumoResultados(lista);
    expect(r.total).toEqual({ enviados: 6, emAndamento: 3, ganhos: 2, perdidos: 2, taxa: 0.5, valorGanho: 140000 });
    expect(r.licitacao).toEqual({ enviados: 2, emAndamento: 0, ganhos: 1, perdidos: 1, taxa: 0.5, valorGanho: 60000 });
    expect(resumoResultados([e("enviado")]).total.taxa).toBeNull();
  });

  it("lista os motivos de reprovação, os mais recentes primeiro", () => {
    const lista = [
      e("reprovado", "subvencao", null, { id: "a", situacaoEm: "2026-10-01T00:00:00Z", resultado: { ...RESULTADO_VAZIO, motivo: "Faltou parceria com ICT", nota: "6,0" } }),
      e("reprovado", "subvencao", null, { id: "b", situacaoEm: "2026-11-01T00:00:00Z", resultado: { ...RESULTADO_VAZIO, motivo: "Orçamento acima do teto" } }),
      e("reprovado", "subvencao", null, { id: "c", resultado: { ...RESULTADO_VAZIO, motivo: "  " } }),
    ];
    expect(motivosDeReprovacao(lista).map((m) => m.id)).toEqual(["b", "a"]);
  });
});
