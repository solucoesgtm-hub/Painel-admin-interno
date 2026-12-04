import type { Metadata } from "next";
import { Inbox } from "lucide-react";
import { CabecalhoPagina, Cartao, EstadoVazio, Etiqueta } from "@/components/ui/base";
import { ListaMetricas, SeletorEnvios } from "@/components/muse/itens";
import { dataHora, diaSemana, data as formatarData } from "@/lib/formato";
import { escolherEdicao, NOME_TURNO, ordenarItens } from "@/lib/regras/muse";
import { listarRelatoriosMuseDoTipo } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";
import { ListaEmails } from "./lista";

export const metadata: Metadata = { title: "E-mail" };

const DIAS = 14;

export default async function Email({ searchParams }: { searchParams: Promise<{ data?: string; turno?: string }> }) {
  await exigirSocio();
  const [relatorios, pedido] = await Promise.all([listarRelatoriosMuseDoTipo("email", DIAS), searchParams]);
  const envios = relatorios.map((r) => ({ data: r.data, turno: r.turno, total: 1, naoLidos: r.lido ? 0 : 1 }));
  const escolhido = escolherEdicao(envios, pedido);
  const r = escolhido ? relatorios.find((x) => x.data === escolhido.data && x.turno === escolhido.turno) : undefined;

  return (
    <>
      <CabecalhoPagina
        titulo="E-mail"
        descricao="Análise prévia da caixa da GTM, feita pela Muse às 9h e às 16h. Os rascunhos são sugestões: copie, revise e responda pelo Gmail."
      />

      {!r ? (
        <Cartao>
          <EstadoVazio
            icone={Inbox}
            titulo="Nenhuma análise de e-mail ainda"
            texto={`A análise aparece aqui depois do primeiro envio da Muse. Mostramos os envios dos últimos ${DIAS} dias.`}
          />
        </Cartao>
      ) : (
        <div className="flex flex-col gap-5">
          <SeletorEnvios edicoes={envios} atual={r} href="/email" />

          <Cartao className="overflow-hidden">
            <header className="flex flex-wrap items-start justify-between gap-3 border-b border-areia px-5 py-4 sm:px-6">
              <div className="min-w-0">
                <h2 className="text-base font-semibold tracking-tight text-tinta">
                  {diaSemana(r.data)}, {formatarData(r.data)} · {NOME_TURNO[r.turno]}
                </h2>
                <p className="text-[13px] text-tinta-3">Recebido em {dataHora(r.atualizadoEm)}</p>
              </div>
              {r.lido ? <Etiqueta tom="ok">Lido</Etiqueta> : <Etiqueta tom="info">Novo</Etiqueta>}
            </header>
            <div className="flex flex-col gap-4 px-5 py-4 sm:px-6">
              <p className="text-[15px] leading-relaxed text-tinta-2">{r.resumo}</p>
              {Object.keys(r.metricas).length > 0 && <ListaMetricas metricas={Object.entries(r.metricas)} />}
            </div>
          </Cartao>

          <ListaEmails itens={ordenarItens(r.itens)} />
        </div>
      )}
    </>
  );
}
