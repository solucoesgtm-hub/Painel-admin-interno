import type { Metadata } from "next";
import { Inbox } from "lucide-react";
import { CabecalhoPagina, Cartao, EstadoVazio, Etiqueta } from "@/components/ui/base";
import { SeletorEnvios } from "@/components/muse/itens";
import { BarraPrioridades, BarrasCategorias, COR_TIPO, IconeTipo, PainelMetricas } from "@/components/muse/visual";
import { dataHora, diaSemana, data as formatarData } from "@/lib/formato";
import { contarPorCategoria, contarPrioridades, escolherEdicao, nomeCategoriaEmail, NOME_TURNO, ordenarItens, serieMetricas } from "@/lib/regras/muse";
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
  const itens = r ? ordenarItens(r.itens) : [];
  const serie = r ? serieMetricas(relatorios, r) : [];
  const categorias = contarPorCategoria(itens).map((c) => ({ nome: nomeCategoriaEmail(c.categoria), total: c.total }));
  const prioridades = contarPrioridades(itens);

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
            <header className="flex flex-wrap items-start justify-between gap-3 px-5 pb-2 pt-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <IconeTipo tipo="email" tamanho="lg" />
                <div className="min-w-0">
                <h2 className="text-base font-semibold tracking-tight text-tinta">
                  {diaSemana(r.data)}, {formatarData(r.data)} · {NOME_TURNO[r.turno]}
                </h2>
                <p className="text-[13px] text-tinta-3">Recebido em {dataHora(r.atualizadoEm)}</p>
                </div>
              </div>
              {r.lido ? <Etiqueta tom="ok">Lido</Etiqueta> : <Etiqueta tom="info">Novo</Etiqueta>}
            </header>
            <div className="flex flex-col gap-4 px-5 pb-5 pt-2 sm:px-6">
              <p className="border-l-[3px] pl-3 text-[15px] leading-relaxed text-tinta" style={{ borderColor: COR_TIPO.email }}>{r.resumo}</p>
              <PainelMetricas metricas={r.metricas} serie={serie} cor={COR_TIPO.email} />
              {itens.length > 0 && (
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-areia p-3.5 sm:grid-cols-2">
                  <BarrasCategorias titulo="E-mails por assunto" dados={categorias} cor={COR_TIPO.email} />
                  <div className="flex flex-col gap-2">
                    <p className="text-xs font-medium text-tinta-3">Prioridade</p>
                    <BarraPrioridades contagem={prioridades} />
                  </div>
                </div>
              )}
            </div>
          </Cartao>

          <ListaEmails itens={itens} />
        </div>
      )}
    </>
  );
}
