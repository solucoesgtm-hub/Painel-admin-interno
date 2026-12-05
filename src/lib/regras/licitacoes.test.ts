// Licitações do PNCP e alertas do radar (etapa 4). Dados fictícios.
import { describe, expect, it } from "vitest";
import { buscarPncp, converterBusca, converterContratacao, ehSoftware, pdfDoPncp, semPrefixo, type ContratacaoPncp } from "../editais/fontes/pncp";
import { avisoEditaisNovos, avisoFalhaFontes, diasDeCalendario, fontesComFalha, lembretesDePrazo } from "./alertas-editais";
import { avaliarEncaixe, PERFIL_GTM_PADRAO, type EditalEncontrado } from "./radar-editais";

const AGORA = new Date("2026-12-04T12:00:00-03:00");

const contratacao = (o: Partial<ContratacaoPncp> = {}): ContratacaoPncp => ({
  numeroControlePNCP: "00000000000191-1-000001/2026",
  objetoCompra: "Contratação de empresa para desenvolvimento de sistema web de agendamento",
  informacaoComplementar: "Exclusiva para ME/EPP.",
  modalidadeNome: "Pregão - Eletrônico",
  dataEncerramentoProposta: "2026-12-15T09:00:00",
  valorTotalEstimado: 60000,
  anoCompra: 2026,
  sequencialCompra: 1,
  orgaoEntidade: { cnpj: "00000000000191", razaoSocial: "Prefeitura Fictícia" },
  unidadeOrgao: { municipioNome: "Cidade Exemplo", ufSigla: "ES" },
  ...o,
});

const encaixe = (e: EditalEncontrado) => avaliarEncaixe(e, PERFIL_GTM_PADRAO, AGORA);

describe("PNCP: leitura", () => {
  it("converte a contratação com fuso de Brasília, link público e valor", () => {
    const e = converterContratacao(contratacao(), AGORA)!;
    expect(e).toMatchObject({
      fonte: "pncp",
      tipo: "licitacao",
      uf: "ES",
      tema: "Pregão - Eletrônico",
      prazo: "2026-12-15T09:00:00-03:00",
      valor: 60000,
      link: "https://pncp.gov.br/app/editais/00000000000191/2026/1",
    });
    expect(e.resumo).toContain("Órgão: Prefeitura Fictícia (Cidade Exemplo/ES).");
  });

  it("descarta o que não é software, vencido ou com valor sigiloso", () => {
    expect(converterContratacao(contratacao({ objetoCompra: "Aquisição de gêneros alimentícios" }), AGORA)).toBeNull();
    expect(converterContratacao(contratacao({ dataEncerramentoProposta: "2026-12-01T09:00:00" }), AGORA)).toBeNull();
    expect(converterContratacao(contratacao({ valorTotalEstimado: 1 }), AGORA)!.valor).toBeNull();
    // Cita "sistema", mas é energia ou impressão.
    expect(ehSoftware("[Portal de Compras Públicas] - Aquisição de Sistemas de Microgeração de Energia Elétrica")).toBe(false);
    expect(ehSoftware("Outsourcing de impressão com software de gerenciamento")).toBe(false);
    expect(ehSoftware("Locação de sistema informatizado de gestão escolar")).toBe(true);
  });

  it("tira o prefixo da plataforma de compras do título", () => {
    expect(semPrefixo("[Portal de Compras Públicas] - Contratação de chatbot")).toBe("Contratação de chatbot");
    const e = converterContratacao(contratacao({ objetoCompra: "[LICITANET] - Desenvolvimento de aplicativo móvel" }), AGORA)!;
    expect(e.titulo).toBe("Desenvolvimento de aplicativo móvel");
  });

  it("converte um item da busca nacional e ignora cancelados", () => {
    const item = {
      numero_controle_pncp: "00000000000272-1-000009/2026",
      description: "Contratação de solução de inteligência artificial para atendimento ao cidadão",
      orgao_nome: "Órgão Fictício",
      orgao_cnpj: "00000000000272",
      ano: "2026",
      numero_sequencial: "9",
      uf: "SC",
      modalidade_licitacao_nome: "Dispensa",
      data_fim_vigencia: "2026-12-20T18:00:00",
      valor_total_estimado: 0,
    };
    expect(converterBusca(item, AGORA)).toMatchObject({ uf: "SC", tema: "Dispensa", valor: null, prazo: "2026-12-20T18:00:00-03:00" });
    expect(converterBusca({ ...item, cancelado: true }, AGORA)).toBeNull();
  });

  it("lê as páginas em paralelo, junta a busca nacional e acha o PDF do edital", async () => {
    const pedidos: string[] = [];
    const fetcher = (async (url: string) => {
      pedidos.push(url);
      if (url.includes("/arquivos")) return Response.json([{ url: "https://pncp.gov.br/arquivo/2", titulo: "termo.docx", tipoDocumentoNome: "Termo de Referência" }, { url: "https://pncp.gov.br/arquivo/1", titulo: "edital.pdf", tipoDocumentoNome: "Edital" }]);
      if (url.includes("/api/search/")) return Response.json({ items: [] });
      const pagina = Number(new URL(url).searchParams.get("pagina"));
      return Response.json({ totalPaginas: 3, data: [contratacao({ numeroControlePNCP: `x-${pagina}`, sequencialCompra: pagina, dataEncerramentoProposta: "2099-01-01T09:00:00" })] });
    }) as unknown as typeof fetch;
    const lista = await buscarPncp(fetcher);
    expect(lista.map((e) => e.chaveFonte).sort()).toEqual(["x-1", "x-2", "x-3"]);
    expect(pedidos.filter((u) => u.includes("/api/search/"))).toHaveLength(4);
    expect(await pdfDoPncp("https://pncp.gov.br/app/editais/00000000000191/2026/1", fetcher)).toBe("https://pncp.gov.br/arquivo/1");
    expect(await pdfDoPncp("https://exemplo.test/outro", fetcher)).toBeNull();
  });
});

describe("PNCP: encaixe", () => {
  it("desenvolvimento sob medida no ES, pregão e exclusivo ME: encaixa (certidões não derrubam)", () => {
    const r = encaixe(converterContratacao(contratacao(), AGORA)!);
    expect(r.nivel).toBe("encaixa");
    expect(r.motivos.map((m) => m.texto).join(" ")).toMatch(/certidões/);
  });

  it("compra de licença pronta, outro estado ou valor alto: talvez; inexigibilidade: não", () => {
    const licenca = converterContratacao(contratacao({ objetoCompra: "Aquisição de licenças de uso de software de banco de dados", informacaoComplementar: "" }), AGORA)!;
    expect(encaixe(licenca).nivel).toBe("talvez");
    const longe = converterContratacao(contratacao({ unidadeOrgao: { municipioNome: "X", ufSigla: "RS" } }), AGORA)!;
    expect(encaixe(longe).nivel).toBe("talvez");
    const caro = converterContratacao(contratacao({ valorTotalEstimado: 3_000_000 }), AGORA)!;
    expect(encaixe(caro).nivel).toBe("talvez");
    const direta = converterContratacao(contratacao({ modalidadeNome: "Inexigibilidade" }), AGORA)!;
    expect(encaixe(direta).nivel).toBe("nao");
  });

  it("o prefixo \"Portal de Compras\" não conta como portal web", () => {
    const e = converterContratacao(
      contratacao({ objetoCompra: "[Portal de Compras Públicas] - Serviços de informática e suporte técnico", informacaoComplementar: "", valorTotalEstimado: 200000 }),
      AGORA,
    )!;
    expect(encaixe(e).nivel).toBe("talvez");
  });
});

describe("alertas do radar", () => {
  it("avisa só quando algum edital novo encaixa", () => {
    expect(avisoEditaisNovos([{ id: "a", titulo: "Talvez", nivel: "talvez" }])).toBeNull();
    expect(avisoEditaisNovos([{ id: "a", titulo: "Chamada fictícia", nivel: "encaixa" }])).toEqual({ titulo: "Edital novo que encaixa com a GTM", texto: "Chamada fictícia.", url: "/editais/a" });
    const v = avisoEditaisNovos([
      { id: "a", titulo: "Chamada A", nivel: "encaixa" },
      { id: "b", titulo: "Chamada B", nivel: "encaixa" },
      { id: "c", titulo: "Chamada C", nivel: "talvez" },
    ])!;
    expect(v).toEqual({ titulo: "2 editais novos encaixam com a GTM", texto: "Chamada A e mais 1 (+1 para avaliar).", url: "/editais?encaixe=encaixa" });
  });

  it("lembra o prazo 7, 3 e 1 dia antes, só dos que vamos inscrever", () => {
    const base = { id: "e1", titulo: "Edital fictício", situacao: "inscrever" as const };
    expect(diasDeCalendario("2026-12-05T00:30:00-03:00", AGORA)).toBe(1);
    expect(diasDeCalendario("2026-12-11T23:59:00-03:00", AGORA)).toBe(7);
    const editais = [
      { ...base, prazo: "2026-12-11T10:00:00-03:00" },
      { ...base, id: "e2", prazo: "2026-12-07T18:00:00-03:00" },
      { ...base, id: "e3", prazo: "2026-12-05T18:00:00-03:00" },
      { ...base, id: "e4", prazo: "2026-12-09T18:00:00-03:00" },
      { ...base, id: "e5", prazo: "2026-12-05T18:00:00-03:00", situacao: "acompanhando" as const },
    ];
    expect(lembretesDePrazo(editais, AGORA).map((l) => [l.url, l.titulo])).toEqual([
      ["/editais/e1", "Prazo de edital em 7 dias"],
      ["/editais/e2", "Prazo de edital em 3 dias"],
      ["/editais/e3", "Prazo de edital termina amanhã"],
    ]);
  });

  it("avisa da fonte na segunda falha seguida, não na primeira nem na terceira", () => {
    const x = (fonte: "fapes" | "pncp" | "cnpq", ok: boolean, dia: number) => ({ fonte, ok, criadoEm: `2026-12-0${dia}T09:00:00.000Z` });
    const execucoes = [x("fapes", false, 4), x("fapes", false, 3), x("fapes", true, 2), x("pncp", false, 4), x("pncp", true, 3), x("cnpq", false, 4), x("cnpq", false, 3), x("cnpq", false, 2)];
    expect(fontesComFalha(execucoes)).toEqual(["fapes"]);
    expect(avisoFalhaFontes(["fapes", "pncp"])!.texto).toMatch(/^FAPES, PNCP não responderam/);
    expect(avisoFalhaFontes([])).toBeNull();
  });
});
