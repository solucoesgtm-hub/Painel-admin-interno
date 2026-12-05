import { describe, expect, it } from "vitest";
import { chaveData, contarPaginasPdf, datasParaAgenda, ehPdf, esquemaAnaliseEdital, esquemaPedidoAgenda, requisitosDaAnalise, urlPdfValida, vereditoDaAnalise, type AnaliseEdital } from "./analise-edital";
import { exemploAnaliseEdital } from "../ia/exemplo-edital";
import type { EditalRadar } from "./radar-editais";

const AGORA = new Date("2026-12-04T12:00:00-03:00");

const base: AnaliseEdital = {
  resumo: "Edital fictício.",
  objetivo: "Apoiar software.",
  publicoElegivel: "Microempresas e MEI.",
  valores: { porProjeto: "Até R$ 50 mil", total: "R$ 1 milhão", contrapartida: "Não exige", usoDoRecurso: "Custeio" },
  cronograma: [
    { etapa: "Inscrições", data: "até 20/12/2026", dataIso: "2026-12-20", pagina: 3 },
    { etapa: "Resultado preliminar", data: "15/01/2027", dataIso: "2027-01-15", pagina: 3 },
    { etapa: "Lançamento", data: "01/11/2026", dataIso: "2026-11-01", pagina: 1 },
    { etapa: "Contratação", data: "a definir", dataIso: null, pagina: null },
  ],
  fases: [],
  criterios: [],
  documentos: [],
  requisitos: [
    { texto: "Sede no ES", eliminatorio: true, marcacao: "atende", pagina: 4, trecho: "sede no Espírito Santo", perfil: "Sede no ES" },
    { texto: "Ser ME ou EPP", eliminatorio: true, marcacao: "atende", pagina: null, trecho: "", perfil: "MEI" },
  ],
  pontosAtencao: [],
  recomendacao: { decisao: "inscrever", texto: "Vale." },
};

const edital = { titulo: "Edital fictício de software", prazo: "2026-12-20T23:59:00-03:00" } as Pick<EditalRadar, "titulo" | "prazo">;

describe("análise de edital", () => {
  it("aceita a resposta no formato esperado", () => {
    expect(esquemaAnaliseEdital.safeParse(base).success).toBe(true);
    expect(esquemaAnaliseEdital.safeParse({ ...base, recomendacao: { decisao: "talvez", texto: "" } }).success).toBe(false);
  });

  it("sem página e trecho, o requisito vira Verificar e o veredito pede conferência", () => {
    const r = requisitosDaAnalise(base);
    expect(r.map((x) => x.marcacao)).toEqual(["atende", "verificar"]);
    expect(vereditoDaAnalise(base)).toEqual({ tipo: "apto_com_ajustes", faltas: ["Ser ME ou EPP"] });
    const reprova = { ...base, requisitos: [{ ...base.requisitos[0]!, marcacao: "nao_atende" as const }] };
    expect(vereditoDaAnalise(reprova).tipo).toBe("nao_apto");
  });

  it("datas para a Agenda: prazo e cronograma futuros, sem repetir inscrições no dia do prazo", () => {
    const d = datasParaAgenda(edital, base, AGORA);
    expect(d.map((x) => [x.data, x.origem])).toEqual([
      ["2026-12-20", "prazo"],
      ["2027-01-15", "cronograma"],
    ]);
    expect(d[0]!.titulo).toBe("Prazo de inscrição — Edital fictício de software");
    expect(datasParaAgenda({ ...edital, prazo: null }, null, AGORA)).toEqual([]);
    expect(esquemaPedidoAgenda.safeParse({ id: "demo-ed-1", socioId: "s1", datas: [chaveData(d[0]!)] }).success).toBe(true);
    expect(esquemaPedidoAgenda.safeParse({ id: "demo-ed-1", socioId: "s1", datas: [] }).success).toBe(false);
  });

  it("PDF: só https com domínio, confere a assinatura e conta páginas", () => {
    expect(urlPdfValida("https://fapes.es.gov.br/edital.pdf")).toBe(true);
    for (const u of ["http://exemplo.test/a.pdf", "https://localhost/a.pdf", "https://127.0.0.1/a.pdf", "https://[::1]/a.pdf", "https://user:x@exemplo.test/a.pdf", "ftp://exemplo.test", "não é link"]) {
      expect(urlPdfValida(u)).toBe(false);
    }
    const pdf = new TextEncoder().encode("%PDF-1.7\n<< /Type /Pages /Count 2 >>\n<< /Type /Page >>\n<< /Type/Page >>");
    expect(ehPdf(pdf)).toBe(true);
    expect(ehPdf(new TextEncoder().encode("<html>"))).toBe(false);
    expect(contarPaginasPdf(pdf)).toBe(2);
  });

  it("o exemplo sem IA segue o formato e deixa tudo em Verificar", () => {
    const e = {
      id: "demo-ed-1", fonte: "fapes", chaveFonte: "1/2026", orgao: "FAPES", titulo: "Edital fictício", resumo: "Resumo fictício.", link: "https://exemplo.test",
      pdfUrl: null, tipo: "subvencao", publico: ["micro"], uf: "ES", tema: "Inovação", prazo: "2026-12-20T23:59:00-03:00", valor: 80000, valorRotulo: "por projeto",
      aberto: true, situacao: "nova", situacaoPor: null, situacaoEm: null, vistoEm: "", criadoEm: "", analiseEm: null, agendaEm: null,
    } satisfies EditalRadar;
    const a = exemploAnaliseEdital(e);
    expect(esquemaAnaliseEdital.safeParse(a).success).toBe(true);
    expect(requisitosDaAnalise(a).every((r) => r.marcacao === "verificar")).toBe(true);
    expect(a.cronograma[0]).toMatchObject({ dataIso: "2026-12-20", data: "20/12/2026" });
  });
});
