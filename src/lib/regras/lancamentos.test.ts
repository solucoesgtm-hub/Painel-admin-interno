// Lançamentos manuais, junção com o extrato e mensalidades. Dados fictícios.
import { describe, expect, it } from "vitest";
import type { LancamentoBanco } from "./financeiro";
import { cobrancasDosContratos, cobrancasParaMostrar, esquemaLancamento, faturamentoDoAno, juntarComBanco, lerReais, type LancamentoManual } from "./lancamentos";

const manual = (p: Partial<LancamentoManual>): LancamentoManual => ({
  id: "m1", tipo: "entrada", valor: 290, data: "2026-11-10", descricao: "Mensalidade (exemplo)", categoria: "Mensalidade",
  contratoId: null, cliente: "", mensalidade: null, comprovante: "", observacoes: "", criadoPor: null, criadoEm: "2026-11-10T12:00:00Z", ...p,
});
const banco = (p: Partial<LancamentoBanco>): LancamentoBanco => ({ id: "b1", data: "2026-11-10", descricao: "Pix recebido", valor: 290, tipo: "entrada", conciliadoCom: null, ...p });

describe("formulário do lançamento", () => {
  const base = { tipo: "entrada", valor: "1.250,50", data: "2026-12-04", descricao: "Implantação (exemplo)", categoria: "Implantação", contratoId: "", cliente: "", mensalidade: "", comprovante: "", observacoes: "" };

  it("lê reais com vírgula e aceita link de comprovante", () => {
    expect(lerReais("R$ 1.250,50")).toBe(1250.5);
    expect(lerReais("80")).toBe(80);
    expect(lerReais("")).toBeNull();
    const r = esquemaLancamento.parse({ ...base, comprovante: "https://exemplo.test/nota.pdf" });
    expect(r).toMatchObject({ valor: 1250.5, contratoId: null, mensalidade: null, comprovante: "https://exemplo.test/nota.pdf" });
  });

  it("recusa valor zero, categoria de outro tipo, link sem https e mensalidade sem contrato", () => {
    const erros = (d: object) => (esquemaLancamento.safeParse({ ...base, ...d }).error?.issues ?? []).map((i) => i.path.join("."));
    expect(erros({ valor: "0" })).toEqual(["valor"]);
    expect(erros({ valor: "abc" })).toEqual(["valor"]);
    expect(erros({ categoria: "Impostos" })).toEqual(["categoria"]);
    expect(erros({ tipo: "saida", categoria: "Impostos" })).toEqual([]);
    expect(erros({ comprovante: "drive.google.com/x" })).toEqual(["comprovante"]);
    expect(erros({ mensalidade: "2026-11" })).toEqual(["mensalidade"]);
    expect(erros({ mensalidade: "2026-11", contratoId: "c1" })).toEqual([]);
  });
});

describe("junção com o banco", () => {
  it("não conta duas vezes o que foi lançado à mão e também está no extrato", () => {
    const r = juntarComBanco(
      [manual({ id: "m1", data: "2026-11-09" }), manual({ id: "m2", tipo: "saida", valor: 50, categoria: "Outros", data: "2026-11-12" })],
      [banco({ id: "b1", data: "2026-11-10" }), banco({ id: "b2", tipo: "saida", valor: 189.9, data: "2026-11-11" })],
    );
    expect(r.map((l) => [l.id, l.origem, l.noBanco])).toEqual([
      ["manual-m2", "manual", false],
      ["b2", "banco", true],
      ["manual-m1", "manual", true],
    ]);
  });

  it("cada item do banco cobre um lançamento só, o de data mais próxima, até 3 dias", () => {
    const r = juntarComBanco(
      [manual({ id: "m1", data: "2026-11-01" }), manual({ id: "m2", data: "2026-11-09", criadoEm: "2026-11-09T00:00:00Z" })],
      [banco({ id: "b1", data: "2026-11-10" })],
    );
    expect(r.filter((l) => l.noBanco).map((l) => l.id)).toEqual(["manual-m2"]);
    expect(r).toHaveLength(2);
    // Valor diferente não junta.
    expect(juntarComBanco([manual({ valor: 291 })], [banco({})])).toHaveLength(2);
  });

  it("aporte dos sócios não conta como faturamento do MEI", () => {
    const l = juntarComBanco([manual({ valor: 1000, categoria: "Aporte dos sócios" }), manual({ id: "m2", valor: 300, data: "2026-02-01" })], [banco({ id: "b9", valor: 50, data: "2025-12-30" })]);
    expect(faturamentoDoAno(l, "2026")).toBe(300);
  });
});

describe("mensalidades dos contratos", () => {
  const c = { id: "c1", cliente: "Padaria Exemplo", produto: "Atendente", inicio: "2026-08-31", fim: "2027-08-30", valorMensal: 290, situacao: "vigente" };

  it("gera uma cobrança por mês desde o início, com vencimento no dia do início", () => {
    const l = cobrancasDosContratos([c], [], "2026-11-17");
    expect(l.map((x) => [x.competencia, x.vencimento])).toEqual([
      ["2026-08", "2026-08-31"],
      ["2026-09", "2026-09-30"],
      ["2026-10", "2026-10-31"],
      ["2026-11", "2026-11-30"],
    ]);
  });

  it("começa no mês em que o contrato entrou no painel e olha no máximo 12 meses", () => {
    expect(cobrancasDosContratos([{ ...c, criadoEm: "2026-10-05T12:00:00Z" }], [], "2026-11-17").map((x) => x.competencia)).toEqual(["2026-10", "2026-11"]);
    expect(cobrancasDosContratos([{ ...c, inicio: "2024-01-10", fim: "2028-01-01" }], [], "2026-11-17")).toHaveLength(12);
    expect(cobrancasDosContratos([{ ...c, situacao: "aguardando" }, { ...c, id: "c2", valorMensal: 0 }], [], "2026-11-17")).toEqual([]);
  });

  it("marca como paga com o lançamento de baixa e mostra só o mês atual e as atrasadas", () => {
    const l = cobrancasDosContratos([c], [{ id: "p1", contratoId: "c1", mensalidade: "2026-09", data: "2026-10-02" }, { id: "p2", contratoId: "c1", mensalidade: "2026-08", data: "2026-08-31" }], "2026-11-17");
    expect(l.find((x) => x.competencia === "2026-09")).toMatchObject({ pagoEm: "2026-10-02", pagamentoId: "p1" });
    expect(cobrancasParaMostrar(l, "2026-11-17").map((x) => x.competencia)).toEqual(["2026-10", "2026-11"]);
  });
});
