import { describe, expect, it } from "vitest";
import { converterFinep } from "../editais/fontes/finep";
import { lerPaginaFapes } from "../editais/fontes/fapes";
import { avaliarEncaixe, diasAtePrazo, lerPrazo, lerReais, lerValor, ordenarEditais, PERFIL_GTM_PADRAO, textoLimpo, type EditalEncontrado } from "./radar-editais";

const AGORA = new Date("2026-12-04T12:00:00-03:00");
const base: EditalEncontrado = {
  fonte: "finep", chaveFonte: "1", orgao: "FINEP", titulo: "Chamada de exemplo", resumo: "", link: "https://exemplo.test",
  pdfUrl: null, tipo: "subvencao", publico: ["startup"], uf: "BR", tema: null, prazo: "2027-01-30T18:00:00.000Z", valor: null, valorRotulo: null,
};

describe("radar de editais — texto", () => {
  it("textoLimpo decodifica entidades e tira tags", () => {
    expect(textoLimpo("EDITAL N&#xBA; 9/2026 &amp; <b>INOVA&#xC7;&#xC3;O</b>")).toBe("EDITAL Nº 9/2026 & INOVAÇÃO");
  });

  it("lerReais entende milhar, centavos e escala", () => {
    expect(lerReais("R$ 1.234.567,89")).toBe(1234567.89);
    expect(lerReais("R$ 12 milhões")).toBe(12_000_000);
    expect(lerReais("R$ 1,5 mil")).toBe(1500);
    expect(lerReais("sem valor")).toBeNull();
  });

  it("lerValor prefere o valor por projeto ao orçamento", () => {
    expect(lerValor("Orçamento da chamada: R$ 2.000.000,00. Até R$ 150.000,00 por projeto.")).toEqual({ valor: 150000, rotulo: "por projeto" });
    expect(lerValor("Orçamento da chamada: R$ 120 milhões")).toEqual({ valor: 120_000_000, rotulo: "orçamento total da chamada" });
    expect(lerValor("Apoio a projetos")).toBeNull();
  });

  it("lerPrazo acha a data depois de 'até' ou 'prazo'", () => {
    expect(lerPrazo("Inscrições até 15/01/2027, às 18h")).toBe("2027-01-15T23:59:00-03:00");
    expect(lerPrazo("Prazo para envio do cadastro: 02/03/2027")).toBe("2027-03-02T23:59:00-03:00");
    expect(lerPrazo("Lançado em 2026")).toBeNull();
  });
});

describe("radar de editais — encaixe", () => {
  const encaixe = (e: Partial<EditalEncontrado>) => avaliarEncaixe({ ...base, ...e }, PERFIL_GTM_PADRAO, AGORA);

  it("encaixa: nacional, startups, tema de software", () => {
    const r = encaixe({ titulo: "Startups de inteligência artificial para o comércio" });
    expect(r.nivel).toBe("encaixa");
    expect(r.motivos.every((m) => m.tipo === "bom")).toBe(true);
  });

  it("não encaixa: prazo vencido, outro estado, só ICT, gestor de fundo, MEI vedado", () => {
    expect(encaixe({ prazo: "2026-11-01T18:00:00.000Z" }).nivel).toBe("nao");
    expect(encaixe({ uf: "SP" }).motivos[0]!.texto).toContain("Restrito a SP");
    expect(encaixe({ publico: ["ict"] }).nivel).toBe("nao");
    expect(encaixe({ titulo: "Seleção de gestor para fundo" }).nivel).toBe("nao");
    expect(encaixe({ resumo: "São vedados MEI nesta chamada. Software." }).nivel).toBe("nao");
    expect(encaixe({ publico: ["media", "grande"] }).nivel).toBe("nao");
  });

  it("talvez: público desconhecido, doutorado, tema amplo ou distante", () => {
    expect(encaixe({ publico: [], titulo: "Software para pequenos negócios" }).nivel).toBe("talvez");
    expect(encaixe({ titulo: "Software", resumo: "Equipe com doutor" }).motivos[0]!.texto).toContain("doutorado");
    expect(encaixe({ titulo: "Programa de inovação" }).motivos[0]!.texto).toContain("Tema amplo");
    expect(encaixe({ titulo: "Ensaios clínicos" }).motivos[0]!.texto).toContain("saúde clínica");
  });

  it("'meio ambiente' não é lido como MEI", () => {
    expect(encaixe({ titulo: "Software para o meio ambiente" }).motivos.some((m) => m.texto.includes("MEI"))).toBe(false);
  });

  it("ordenarEditais: encaixe primeiro, depois o prazo mais próximo, sem prazo no fim", () => {
    const l = ordenarEditais([
      { id: "a", encaixe: { nivel: "talvez", motivos: [] }, prazo: "2027-01-01T00:00:00Z" },
      { id: "b", encaixe: { nivel: "encaixa", motivos: [] }, prazo: null },
      { id: "c", encaixe: { nivel: "encaixa", motivos: [] }, prazo: "2027-02-01T00:00:00Z" },
    ]);
    expect(l.map((x) => x.id)).toEqual(["c", "b", "a"]);
  });

  it("diasAtePrazo", () => {
    expect(diasAtePrazo("2026-12-10T12:00:00-03:00", AGORA)).toBe(6);
    expect(diasAtePrazo(null, AGORA)).toBeNull();
  });
});

describe("radar de editais — fontes", () => {
  it("FINEP: converte e descarta encerradas e antigas sem prazo", () => {
    const c = {
      id: 10, titulo: "Chamada fictícia de software", situacao: { key: "aberta" }, publicoAlvo: [{ key: "startup" }, { key: "empresa1" }],
      tipoDeOportunidade: { key: "naoReembolsavel" }, regiao: { key: "todoBrasil" }, temaPrincipal: { name: "Tecnologias Digitais" },
      prazoProposto: "2027-01-30T18:00:00.000Z", descricao: "<p>Orçamento: R$ 5 milhões. Edital em https://exemplo.test/edital.pdf</p>",
    };
    const e = converterFinep(c, AGORA)!;
    expect(e).toMatchObject({ chaveFonte: "10", tipo: "subvencao", publico: ["startup", "micro"], uf: "BR", valor: 5_000_000, pdfUrl: "https://exemplo.test/edital.pdf" });
    expect(converterFinep({ ...c, prazoProposto: "2026-10-01T18:00:00.000Z" }, AGORA)).toBeNull();
    expect(converterFinep({ ...c, prazoProposto: null, dataDePublicacao: "2024-01-01T00:00:00Z" }, AGORA)).toBeNull();
    expect(converterFinep({ ...c, regiao: { key: "norte", name: "Norte" } }, AGORA)!.uf).toBe("Norte");
    expect(converterFinep({ ...c, titulo: "FIP Startups (exemplo)" }, AGORA)!.tipo).toBe("investimento");
  });

  it("FAPES: lê título, descrição, PDF principal e número do edital", () => {
    const html = `<div class="galeria-lista-arquivos-wrapper"><ul>
      <div class="accordion-item"><h2><button class="accordion-button collapsed btn-header-galeria" type="button">
        EDITAL FAPES N&#xBA; 7/2026 - PROGRAMA DE EXEMPLO</button></h2>
        <table><tr><td><a class="link-conteudo-arquivos" href="/media/Editais/edital_7.pdf?v=1" title="Ver">EDITAL FAPES N&#xBA; 7/2026 - PROGRAMA DE EXEMPLO</a>
        <br><span class="descricao-conteudo-arquivos text-muted">Apoio a startups capixabas de software. Inscri&#xE7;&#xF5;es at&#xE9; 20/01/2027.</span></td></tr>
        <tr><td><a class="link-conteudo-arquivos" href="/media/Editais/anexo_1.pdf" title="Ver">ANEXO I - FORMULÁRIO</a></td></tr></table></div>
      <div class="accordion-item"><h2><button class="accordion-button" type="button">Documentos gerais</button></h2></div>
    </ul></div>`;
    const [e, ...resto] = lerPaginaFapes(html, "https://fapes.es.gov.br/inovacao");
    expect(resto).toHaveLength(0);
    expect(e).toMatchObject({
      fonte: "fapes", chaveFonte: "7/2026", titulo: "EDITAL FAPES Nº 7/2026 - PROGRAMA DE EXEMPLO", uf: "ES", tipo: "subvencao",
      pdfUrl: "https://fapes.es.gov.br/media/Editais/edital_7.pdf?v=1", prazo: "2027-01-20T23:59:00-03:00", tema: "Inovação",
    });
    expect(lerPaginaFapes("<html>sem lista</html>", "x")).toEqual([]);
  });
});
