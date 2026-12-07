import type { Metadata } from "next";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Download, Landmark, PenLine, PiggyBank, Receipt, Scale } from "lucide-react";
import { PainelEntradas } from "@/components/graficos";
import { Contagem } from "@/components/ui/contagem";
import {
  Avatar,
  Aviso,
  BotaoLink,
  CabecalhoCartao,
  CabecalhoPagina,
  Cartao,
  EstadoVazio,
  Etiqueta,
  Medidor,
  Metrica,
  Tabela,
  Td,
  Th,
  Tr,
} from "@/components/ui/base";
import { lerCaixa, lerMensalidades, meiDoAno } from "@/lib/caixa";
import { brl, data, dataHora, hojeISO, pct } from "@/lib/formato";
import { categoriaSaida, dividirEntreSocios, situacaoMensalidade } from "@/lib/regras/financeiro";
import { cobrancasParaMostrar, nomeMes } from "@/lib/regras/lancamentos";
import { buscarEmpresa, listarContratos, listarSocios } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";
import { fotoDoSocio } from "@/lib/regras/avatar";
import { BotaoEditarLancamento, BotaoMarcarPago, BotaoNovoLancamento, EditorLancamentos, LinkComprovante } from "./lancamentos";

export const metadata: Metadata = { title: "Financeiro" };

export default async function Financeiro() {
  await exigirSocio();
  const hoje = hojeISO();
  const mesAtual = hoje.slice(0, 7);
  const ano = hoje.slice(0, 4);

  const [caixa, contratos, socios, empresa] = await Promise.all([lerCaixa(hoje), listarContratos(), listarSocios(), buscarEmpresa()]);
  const { cobrancas: todasCobrancas, extrato, pagamentos } = await lerMensalidades(hoje, contratos, caixa);
  const real = caixa.fonte === "inter";
  const saldo = caixa.saldo;

  // Mensalidades: as do mês e as de meses anteriores ainda em aberto.
  const cobrancas = cobrancasParaMostrar(todasCobrancas, hoje);
  const lancamentos = extrato
    .filter((l) => l.data.startsWith(mesAtual))
    .map((l) => (l.tipo === "saida" ? { ...l, categoria: l.categoria ?? categoriaSaida(l.descricao) } : l));

  // Números do mês: lançamentos manuais + extrato do banco, sem contar duas vezes.
  const serie = caixa.serie;
  const mes = serie.at(-1)!;
  const resultado = mes.entradas - mes.saidas;
  const partes = dividirEntreSocios(Math.max(0, resultado), Math.max(1, socios.length));
  const mei = meiDoAno(Number(ano), caixa.faturadoNoAno, empresa.abertura || null);

  const entradas = lancamentos.filter((l) => l.tipo === "entrada");
  const pendentes = entradas.filter((l) => l.origem === "banco" && !l.conciliadoCom);
  const porCategoria = Object.entries(
    lancamentos
      .filter((l) => l.tipo === "saida")
      .reduce<Record<string, number>>((a, l) => ({ ...a, [l.categoria ?? "Outros"]: (a[l.categoria ?? "Outros"] ?? 0) + l.valor }), {}),
  ).sort((a, b) => b[1] - a[1]);
  const totalSaidas = porCategoria.reduce((s, [, v]) => s + v, 0);
  const emAberto = cobrancas.filter((c) => !c.pagoEm);
  const atrasadas = emAberto.filter((c) => situacaoMensalidade(c.vencimento, c.pagoEm, hoje) === "atrasado");
  const contratosOpcoes = contratos.filter((c) => c.situacao !== "encerrado").map((c) => ({ id: c.id, cliente: c.cliente, produto: c.produto }));

  return (
    <EditorLancamentos contratos={contratosOpcoes}>
      <CabecalhoPagina
        titulo="Financeiro"
        descricao="Entradas e saídas lançadas aqui e o extrato do banco (somente leitura), mensalidades dos contratos, saídas por categoria e divisão do resultado."
        acoes={
          <>
            <BotaoLink href={`/financeiro/planilha?mes=${mesAtual}`} prefetch={false} variante="secundario" icone={Download}>
              Planilha do contador
            </BotaoLink>
            <BotaoNovoLancamento />
          </>
        }
      />

      {caixa.fonte === "demo" && (
        <Aviso tom="info" titulo="Banco em demonstração" className="mb-4">
          Saldo, extrato e os meses anteriores são fictícios. Os lançamentos que você fizer aqui entram nas contas normalmente.
        </Aviso>
      )}
      {caixa.fonte === "desligado" && (
        <Aviso tom="info" titulo="Banco Inter ainda não ligado" className="mb-4">
          Os números vêm só do que for lançado aqui (botão Novo lançamento e Marcar como pago). Quando a leitura do Inter for ligada em Conexões, o extrato entra junto e o que já foi lançado não conta duas vezes.
        </Aviso>
      )}
      {caixa.erro && (
        <Aviso tom="risco" titulo="Não foi possível ler o banco" className="mb-4">
          {caixa.erro} Os números abaixo mostram só os lançamentos feitos aqui até a leitura voltar. Confira em Conexões.
        </Aviso>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica
          destaque
          className="animate-surgir escala-1"
          rotulo="Saldo em conta"
          valor={saldo ? <Contagem valor={saldo.disponivel} formato="brl" /> : "—"}
          icone={Landmark}
          tom="azul"
          detalhe={saldo ? `${real ? "Banco Inter" : "Demonstração"} · ${dataHora(saldo.consultadoEm)}` : caixa.fonte === "desligado" ? "Aparece quando o banco for ligado" : "Sem leitura do banco"}
        />
        <Metrica className="animate-surgir escala-2" rotulo="Entradas do mês" valor={<Contagem valor={mes.entradas} formato="brl" />} icone={ArrowDownLeft} tom="ok" detalhe={`${entradas.length} recebimento(s) no mês`} />
        <Metrica className="animate-surgir escala-3" rotulo="Saídas do mês" valor={<Contagem valor={mes.saidas} formato="brl" />} icone={ArrowUpRight} tom="risco" detalhe={porCategoria[0] ? `Maior gasto: ${porCategoria[0][0]}` : "Sem saídas no mês"} />
        <Metrica
          className="animate-surgir escala-4"
          rotulo="Resultado do mês"
          valor={<Contagem valor={resultado} formato="brl" />}
          icone={PiggyBank}
          tom={resultado < 0 ? "risco" : "azul"}
          detalhe={mes.entradas > 0 ? `Margem de ${pct(resultado / mes.entradas)}` : "Sem entradas no mês"}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Cartao className="animate-surgir escala-2 xl:col-span-2">
          <PainelEntradas dados={serie} />
        </Cartao>
        <Cartao className="animate-surgir escala-3">
          <CabecalhoCartao titulo="Divisão do resultado" descricao={`Partes iguais entre os ${socios.length} sócios`} />
          <ul className="divide-y divide-areia">
            {socios.map((s, i) => (
              <li key={s.id} className="flex items-center gap-3 px-5 py-3.5">
                <Avatar foto={fotoDoSocio(s)} nome={s.nome} cor={s.cor} />
                <span className="flex-1 text-sm font-medium">{s.nome}</span>
                <span className="numeros font-semibold">{brl(partes[i] ?? 0)}</span>
              </li>
            ))}
          </ul>
          {resultado < 0 && <p className="px-5 pb-3 text-xs text-risco">Resultado negativo no mês: nada a dividir.</p>}
          <div className="border-t border-areia p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 text-tinta-3">
                <Scale aria-hidden className="size-4" />
                Teto do MEI
              </span>
              <span className="numeros font-medium">{pct(mei.uso)}</span>
            </div>
            <div className="mt-2">
              <Medidor valor={mei.uso} marca={0.8} rotulo="Uso do teto do MEI" tom={mei.nivel === "ok" ? "azul" : "alerta"} />
            </div>
            <p className="mt-2 text-xs text-tinta-3">
              {brl(caixa.faturadoNoAno)} de {brl(mei.limite)} · alerta em 80% · aportes dos sócios não contam
            </p>
          </div>
        </Cartao>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Cartao className="animate-surgir escala-3">
          <CabecalhoCartao
            titulo="Mensalidades"
            descricao={
              cobrancas.length
                ? `${brl(emAberto.reduce((s, c) => s + c.valor, 0))} em aberto${atrasadas.length ? ` · ${atrasadas.length} em atraso` : ""} · contratos vigentes`
                : "Nenhum contrato vigente com mensalidade"
            }
          />
          {cobrancas.length === 0 ? (
            <EstadoVazio icone={Receipt} titulo="Sem mensalidades" texto="Contratos vigentes com valor mensal geram uma cobrança por mês, a partir do mês em que foram cadastrados." />
          ) : (
            <Tabela rotulo="Mensalidades" className="[&_table]:min-w-[600px]">
              <thead>
                <tr>
                  <Th>Cliente</Th>
                  <Th>Vencimento</Th>
                  <Th>Situação</Th>
                  <Th className="text-right">Valor</Th>
                  <Th><span className="sr-only">Ações</span></Th>
                </tr>
              </thead>
              <tbody>
                {cobrancas.map((m) => {
                  const s = situacaoMensalidade(m.vencimento, m.pagoEm, hoje);
                  const pagamento = m.pagamentoId ? pagamentos.find((p) => p.id === m.pagamentoId) : undefined;
                  return (
                    <Tr key={m.id}>
                      <Td>
                        <p className="text-[13px] font-medium">{m.cliente}</p>
                        <p className="text-xs text-tinta-3">{m.produto} · {nomeMes(m.competencia)}</p>
                      </Td>
                      <Td className="numeros text-[13px]">{data(m.vencimento)}</Td>
                      <Td>
                        <Etiqueta tom={s === "pago" ? "ok" : s === "atrasado" ? "risco" : "alerta"}>
                          {s === "pago" ? `Pago ${m.pagoEm ? data(m.pagoEm).slice(0, 5) : ""}${m.pelaConciliacao ? " · extrato" : ""}` : s === "atrasado" ? "Atrasado" : "A vencer"}
                        </Etiqueta>
                      </Td>
                      <Td className="numeros text-right">{brl(m.valor)}</Td>
                      <Td className="text-right">
                        {pagamento ? (
                          <BotaoEditarLancamento lancamento={pagamento} rotulo="Pagamento" />
                        ) : !m.pagoEm ? (
                          <BotaoMarcarPago contratoId={m.contratoId} cliente={m.cliente} competencia={m.competencia} valor={m.valor} />
                        ) : null}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Tabela>
          )}
        </Cartao>

        <Cartao className="animate-surgir escala-4">
          <CabecalhoCartao
            titulo="Lançamentos do mês"
            descricao={
              pendentes.length
                ? `${pendentes.length} entrada(s) do banco sem mensalidade correspondente: confira`
                : lancamentos.length
                  ? "Lançados aqui e lidos do banco, sem repetição"
                  : "Nada no mês ainda"
            }
          />
          {lancamentos.length === 0 ? (
            <EstadoVazio icone={PenLine} titulo="Sem lançamentos no mês" texto="Use Novo lançamento para registrar entradas e saídas. Com o Inter ligado, o extrato aparece aqui também." />
          ) : (
            <ul className="rolagem-fina max-h-[560px] divide-y divide-areia overflow-y-auto">
              {lancamentos.map((e) => (
                <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                  <span className={`grid size-9 shrink-0 place-items-center rounded-md ${e.tipo === "entrada" ? "bg-ok-suave text-ok" : "bg-risco-suave text-risco"}`}>
                    {e.tipo === "entrada" ? <ArrowDownLeft aria-hidden className="size-4" /> : <ArrowUpRight aria-hidden className="size-4" />}
                    <span className="sr-only">{e.tipo === "entrada" ? "Entrada" : "Saída"}</span>
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium">{e.descricao}</p>
                    <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-tinta-3">
                      <span className="numeros">{data(e.data)}</span>
                      <span aria-hidden>·</span>
                      {e.tipo === "saida" ? (
                        <span>{e.categoria}</span>
                      ) : e.conciliadoCom ? (
                        <span className="inline-flex items-center gap-1 text-ok">
                          <CheckCircle2 aria-hidden className="size-3" />
                          {e.conciliadoCom}
                        </span>
                      ) : e.origem === "manual" ? (
                        <span>{e.categoria}</span>
                      ) : (
                        <span className="text-alerta">Sem mensalidade correspondente</span>
                      )}
                      {e.origem === "manual" && (
                        <>
                          <span aria-hidden>·</span>
                          <span className="inline-flex items-center gap-1">
                            <PenLine aria-hidden className="size-3" />
                            {e.noBanco ? "Lançado aqui · também no extrato" : "Lançado aqui"}
                          </span>
                        </>
                      )}
                      {e.manual?.comprovante && (
                        <>
                          <span aria-hidden>·</span>
                          <LinkComprovante href={e.manual.comprovante} />
                        </>
                      )}
                    </p>
                  </div>
                  <span className={`numeros shrink-0 text-sm font-semibold ${e.tipo === "entrada" ? "text-ok" : "text-tinta"}`}>
                    {e.tipo === "entrada" ? "+" : "−"}
                    {brl(e.valor)}
                  </span>
                  {e.manual && <BotaoEditarLancamento lancamento={e.manual} />}
                </li>
              ))}
            </ul>
          )}
        </Cartao>
      </div>

      <Cartao className="mt-4 animate-surgir escala-5">
        <CabecalhoCartao titulo="Saídas do mês por categoria" descricao={`${brl(totalSaidas)} no total · do lançamento ou reconhecida pela descrição do extrato`} />
        {porCategoria.length === 0 ? (
          <EstadoVazio icone={Receipt} titulo="Sem saídas no mês" texto="Saídas lançadas aqui ou lidas do extrato são agrupadas por categoria." />
        ) : (
          <ul className="grid grid-cols-1 gap-x-8 gap-y-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {porCategoria.map(([nome, valor]) => (
              <li key={nome}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-tinta-2">
                    <Receipt aria-hidden className="size-3.5 text-tinta-3" />
                    {nome}
                  </span>
                  <span className="numeros font-semibold">{brl(valor)}</span>
                </div>
                <div className="mt-2">
                  <Medidor valor={totalSaidas ? valor / totalSaidas : 0} rotulo={`${nome}: ${pct(totalSaidas ? valor / totalSaidas : 0)} das saídas`} tom="azul" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </EditorLancamentos>
  );
}
