import { describe, expect, it } from "vitest";
import { finalidadeDoUso, HORARIOS_MUSE, HORARIOS_RADAR, maisRecente, pendenciasDaMuse, resumoUsoIa, situacaoRotina, ultimoHorarioEsperado } from "./automacao";
import type { ItemMuse, RelatorioMuse } from "./muse";

// Horários em Brasília (UTC−3) escritos em UTC.
const br = (dia: string, hora: string) => new Date(`${dia}T${hora}:00-03:00`);

describe("Automação: horários das rotinas", () => {
  it("acha o último horário esperado, com 1 h de folga", () => {
    expect(ultimoHorarioEsperado(br("2026-12-07", "11:20"), HORARIOS_MUSE).toISOString()).toBe(br("2026-12-07", "09:00").toISOString());
    // Às 9h30 a rotina das 9h ainda está na folga: vale a das 16h de ontem.
    expect(ultimoHorarioEsperado(br("2026-12-07", "09:30"), HORARIOS_MUSE).toISOString()).toBe(br("2026-12-06", "16:00").toISOString());
    expect(ultimoHorarioEsperado(br("2026-12-07", "05:00"), HORARIOS_RADAR).toISOString()).toBe(br("2026-12-06", "06:00").toISOString());
    // Perto da meia-noite em Brasília (já é outro dia em UTC).
    expect(ultimoHorarioEsperado(br("2026-12-07", "23:30"), HORARIOS_MUSE).toISOString()).toBe(br("2026-12-07", "16:00").toISOString());
  });

  it("em dia, atrasada ou sem registro", () => {
    const agora = br("2026-12-07", "11:20");
    // A Muse mandou às 8h58: conta como a rotina das 9h.
    expect(situacaoRotina(br("2026-12-07", "08:58").toISOString(), agora, HORARIOS_MUSE)).toBe("em_dia");
    expect(situacaoRotina(br("2026-12-06", "16:00").toISOString(), agora, HORARIOS_MUSE)).toBe("atrasada");
    expect(situacaoRotina(null, agora, HORARIOS_MUSE)).toBe("sem_registro");
    expect(situacaoRotina(br("2026-12-07", "06:01").toISOString(), agora, HORARIOS_RADAR)).toBe("em_dia");
    expect(situacaoRotina(br("2026-12-05", "06:01").toISOString(), agora, HORARIOS_RADAR)).toBe("atrasada");
  });
});

describe("Automação: uso da IA", () => {
  it("reconhece a finalidade pelo nome gravado", () => {
    expect(finalidadeDoUso("Escopo de contrato — Padaria")).toBe("contrato");
    expect(finalidadeDoUso("Análise de edital — FAPES 29/2026")).toBe("edital");
    expect(finalidadeDoUso("Relatório do lead (lead excluído)")).toBe("diagnostico");
    expect(finalidadeDoUso("Outra coisa")).toBeNull();
  });

  it("soma o custo do mês e guarda o último uso de cada finalidade", () => {
    const r = resumoUsoIa(
      [
        { nome: "Relatório do lead", custoBRL: 1.83, em: "2026-12-07T14:13:05Z" },
        { nome: "Relatório do lead", custoBRL: 0.42, em: "2026-12-07T14:02:07Z" },
        { nome: "Análise de edital — X", custoBRL: 4.77, em: "2026-11-30T10:00:00Z" },
        { nome: "Escopo de contrato — Y", custoBRL: 0.01, em: "2026-12-07T13:59:10Z" },
      ],
      new Date("2026-12-01T03:00:00Z"),
    );
    expect(r.diagnostico).toEqual({ custoMes: 2.25, ultima: "2026-12-07T14:13:05Z", usosMes: 2 });
    // Do mês passado: entra como último uso, não no custo do mês.
    expect(r.edital).toEqual({ custoMes: 0, ultima: "2026-11-30T10:00:00Z", usosMes: 0 });
    expect(r.contrato.custoMes).toBe(0.01);
  });
});

describe("Automação: o que espera um sócio", () => {
  const item = (titulo: string, extra: Partial<ItemMuse> = {}): ItemMuse => ({
    titulo, categoria: null, prioridade: null, resumo: null, link: null, quando: null, status: null, rascunho: null, metricas: null, ...extra,
  });
  const rel = (id: string, data: string, turno: "manha" | "tarde", itens: ItemMuse[]): RelatorioMuse => ({
    id, data, turno, tipo: "email", resumo: "", itens, metricas: {}, lido: false, lidoPor: null, atualizadoEm: `${data}T12:00:00Z`,
  });

  it("separa e-mails de prioridade alta e campanhas aguardando aprovação", () => {
    const p = pendenciasDaMuse(
      rel("e", "2026-12-07", "manha", [item("Cliente", { prioridade: "alta" }), item("Newsletter", { prioridade: "baixa" })]),
      rel("a", "2026-12-07", "manha", [item("Campanha nova", { status: "Aguardando aprovação" }), item("Ativa", { status: "ativa" })]),
    );
    expect(p.emails.map((i) => i.titulo)).toEqual(["Cliente"]);
    expect(p.campanhas.map((i) => i.titulo)).toEqual(["Campanha nova"]);
    expect(pendenciasDaMuse(null, null)).toEqual({ emails: [], campanhas: [] });
  });

  it("pega o relatório mais recente", () => {
    const lista = [rel("1", "2026-12-06", "tarde", []), rel("2", "2026-12-07", "manha", []), rel("3", "2026-12-07", "tarde", [])];
    expect(maisRecente(lista)?.id).toBe("3");
    expect(maisRecente([])).toBeNull();
  });
});
