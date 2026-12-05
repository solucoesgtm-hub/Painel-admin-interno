// Documentos e certidões da GTM. Dados fictícios.
import { describe, expect, it } from "vitest";
import { avisosDeVencimento, certidoesPedindoAtencao, cruzarDocumento, esquemaDocumento, situacaoDocumento, tiposCitados, type DocumentoEmpresa } from "./documentos";

const HOJE = "2026-12-04";
const doc = (o: Partial<DocumentoEmpresa>): DocumentoEmpresa => ({
  id: "d1", tipo: "cnd_federal", nome: "Certidão federal", validade: "2027-03-01", emitidoEm: null, link: "", observacoes: "", atualizadoEm: "", ...o,
});

describe("documentos da GTM", () => {
  it("situação: válida, vence em até 15 dias, vencida; sem validade fica válida", () => {
    expect(situacaoDocumento(doc({}), HOJE)).toEqual({ tipo: "valido", dias: 87 });
    expect(situacaoDocumento(doc({ validade: "2026-12-19" }), HOJE)).toEqual({ tipo: "vence", dias: 15 });
    expect(situacaoDocumento(doc({ validade: "2026-12-04" }), HOJE)).toEqual({ tipo: "vence", dias: 0 });
    expect(situacaoDocumento(doc({ validade: "2026-12-02" }), HOJE)).toEqual({ tipo: "vencido", dias: 2 });
    expect(situacaoDocumento(doc({ tipo: "atestado", validade: null }), HOJE)).toEqual({ tipo: "valido", dias: null });
  });

  it("certidões pedindo atenção, das mais urgentes; atestado não entra", () => {
    const docs = [
      doc({ id: "a", validade: "2026-12-15" }),
      doc({ id: "b", tipo: "crf_fgts", validade: "2026-12-01" }),
      doc({ id: "c", tipo: "cndt", validade: "2027-05-01" }),
      doc({ id: "d", tipo: "atestado", validade: "2026-12-05" }),
    ];
    expect(certidoesPedindoAtencao(docs, HOJE).map((x) => [x.d.id, x.s.tipo])).toEqual([["b", "vencido"], ["a", "vence"]]);
  });

  it("avisa a 15 e a 3 dias e no dia seguinte ao vencimento", () => {
    const docs = [doc({ id: "a", validade: "2026-12-19" }), doc({ id: "b", nome: "FGTS", tipo: "crf_fgts", validade: "2026-12-07" }), doc({ id: "c", nome: "CNDT", tipo: "cndt", validade: "2026-12-03" }), doc({ id: "d", validade: "2026-12-10" })];
    expect(avisosDeVencimento(docs, HOJE).map((a) => a.titulo)).toEqual(["Certidão federal vence em 15 dias", "FGTS vence em 3 dias", "CNDT venceu"]);
  });

  it("reconhece os documentos pedidos no edital", () => {
    expect(tiposCitados("Certidões negativas de débitos federal, estadual e municipal")).toEqual(["cnd_federal", "cnd_estadual", "cnd_municipal"]);
    expect(tiposCitados("Prova de regularidade perante o FGTS (CRF)")).toEqual(["crf_fgts"]);
    expect(tiposCitados("Certidão Negativa de Débitos Trabalhistas")).toEqual(["cndt"]);
    expect(tiposCitados("Atestado de capacidade técnica compatível com o objeto")).toEqual(["atestado"]);
    expect(tiposCitados("Plano de trabalho assinado")).toEqual([]);
  });

  it("cruza o pedido com o que a GTM tem: tem, vencido ou falta", () => {
    const docs = [doc({ id: "f" }), doc({ id: "g", tipo: "crf_fgts", validade: "2026-11-30" })];
    const r = cruzarDocumento("Certidões federal e do FGTS e trabalhista", docs, HOJE);
    expect(r.map((x) => x.tipo)).toEqual(["tem", "vencido", "falta"]);
    expect(cruzarDocumento("Plano de negócios", docs, HOJE)).toEqual([{ tipo: "desconhecido" }]);
  });

  it("formulário: certidão exige validade; link só https", () => {
    const base = { tipo: "cnd_federal", nome: "Certidão federal", validade: "2027-01-10", emitidoEm: "2026-12-01", link: "", observacoes: "" };
    expect(esquemaDocumento.safeParse(base).success).toBe(true);
    expect(esquemaDocumento.safeParse({ ...base, validade: "" }).success).toBe(false);
    expect(esquemaDocumento.safeParse({ ...base, tipo: "atestado", validade: "" }).success).toBe(true);
    expect(esquemaDocumento.safeParse({ ...base, link: "http://exemplo.test/a.pdf" }).success).toBe(false);
    expect(esquemaDocumento.safeParse({ ...base, link: "https://drive.google.com/file/d/exemplo" }).success).toBe(true);
    expect(esquemaDocumento.safeParse({ ...base, validade: "2026-11-01" }).success).toBe(false);
  });
});
