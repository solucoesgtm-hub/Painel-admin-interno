import type { Metadata } from "next";
import { ArrowRight, CheckCircle2, Newspaper, Siren } from "lucide-react";
import { Aviso, BotaoLink, CabecalhoPagina, Cartao, EstadoVazio, Etiqueta } from "@/components/ui/base";
import { LinhaItem, SeletorEnvios } from "@/components/muse/itens";
import { TendenciaMuse } from "@/components/muse/tendencia";
import { BarraPrioridades, BarrasCategorias, BlocosEnvio, COR_TIPO, IconeTipo, ListaUrgentes, PainelMetricas, type ResumoTipo } from "@/components/muse/visual";
import { dataHora, diaSemana, data as formatarData } from "@/lib/formato";
import {
  contarPorCategoria,
  contarPrioridades,
  escolherEdicao,
  itensUrgentes,
  metricaEmReais,
  nomeCategoriaEmail,
  nomeMetrica,
  NOME_TIPO,
  NOME_TURNO,
  ordenarItens,
  ordenarRelatorios,
  serieMetricas,
  TIPOS_MUSE,
  tiposFaltando,
  valorMetrica,
  type PontoSerie,
  type RelatorioMuse,
  type TipoMuse,
} from "@/lib/regras/muse";
import { listarEdicoesMuse, listarHistoricoMuse, listarRelatoriosMuse } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";
import { BotaoMarcarLido } from "./interacoes";

export const metadata: Metadata = { title: "Relatórios da Muse" };

/** E-mail e sugestões têm tela própria, com mais detalhes e ações. */
const TELA_DO_TIPO: Partial<Record<TipoMuse, { href: string; rotulo: string }>> = {
  email: { href: "/email", rotulo: "Abrir em E-mail" },
  sugestoes: { href: "/posts", rotulo: "Aprovar em Posts" },
};
/** Número de destaque de cada tipo no bloco do topo (quando a Muse mandou essa métrica). */
const DESTAQUE_TIPO: Partial<Record<TipoMuse, string>> = { email: "recebidos", postagens: "agendados", redes: "alcance", anuncios: "gasto" };
/** Tipos com gráfico de tendência grande. */
const COM_TENDENCIA = new Set<TipoMuse>(["redes", "anuncios"]);
const DIAS_HISTORICO = 10;

export default async function PaginaMuse({ searchParams }: { searchParams: Promise<{ data?: string; turno?: string }> }) {
  await exigirSocio();
  const [edicoes, pedido, historico] = await Promise.all([listarEdicoesMuse(), searchParams, listarHistoricoMuse(DIAS_HISTORICO)]);
  const atual = escolherEdicao(edicoes, pedido);
  const relatorios = atual ? ordenarRelatorios(await listarRelatoriosMuse(atual.data, atual.turno)) : [];
  const faltando = atual ? tiposFaltando(relatorios) : [];
  const urgentes = itensUrgentes(relatorios);

  const series = new Map<TipoMuse, PontoSerie[]>();
  if (atual) for (const t of TIPOS_MUSE) series.set(t, serieMetricas(historico.filter((r) => r.tipo === t), atual));

  const blocos: ResumoTipo[] = TIPOS_MUSE.map((tipo) => {
    const r = relatorios.find((x) => x.tipo === tipo);
    const chave = DESTAQUE_TIPO[tipo];
    const valor = r && chave ? r.metricas[chave] : undefined;
    return {
      tipo,
      nome: NOME_TIPO[tipo],
      chegou: !!r,
      lido: !!r?.lido,
      itens: r?.itens.length ?? 0,
      urgentes: r ? r.itens.filter((i) => i.prioridade === "alta").length : 0,
      destaque: chave && valor !== undefined ? `${valorMetrica(chave, valor)} ${nomeMetrica(chave).toLowerCase()}` : null,
    };
  });

  return (
    <>
      <CabecalhoPagina
        titulo="Relatórios da Muse"
        descricao="O que a Muse encontrou no e-mail, nas postagens, nas redes e nos anúncios. Ela envia duas vezes por dia, às 9h e às 16h."
        acoes={atual && atual.naoLidos > 0 ? <BotaoMarcarLido data={atual.data} turno={atual.turno} /> : undefined}
      />

      {!atual ? (
        <Cartao>
          <EstadoVazio
            icone={Newspaper}
            titulo="Nenhum relatório ainda"
            texto="Os relatórios aparecem aqui assim que a Muse fizer o primeiro envio. Se já passou das 9h ou das 16h, confira a configuração dela."
          />
        </Cartao>
      ) : (
        <div className="flex flex-col gap-5">
          <SeletorEnvios edicoes={edicoes} atual={atual} href="/muse" />

          <Cartao className="animate-surgir overflow-hidden">
            <div className="flex flex-wrap items-end justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-tinta-3">Envio</p>
                <h2 className="text-xl font-semibold tracking-tight text-tinta first-letter:uppercase">
                  {diaSemana(atual.data)}, {formatarData(atual.data)} · {NOME_TURNO[atual.turno]}
                </h2>
              </div>
              {atual.naoLidos > 0 ? (
                <Etiqueta tom="info">{atual.naoLidos} de {atual.total} sem leitura</Etiqueta>
              ) : (
                <Etiqueta tom="ok">Tudo lido</Etiqueta>
              )}
            </div>
            <div className="px-5 pb-5 sm:px-6">
              <BlocosEnvio blocos={blocos} />
            </div>
          </Cartao>

          {faltando.length > 0 && (
            <Aviso tom="alerta" titulo="Faltam relatórios neste envio">
              Não chegaram: {faltando.map((t) => NOME_TIPO[t]).join(", ")}. A Muse deve mandar todos os tipos, mesmo sem novidade.
            </Aviso>
          )}

          <Cartao className="animate-surgir escala-2 overflow-hidden">
            <div className="flex items-center gap-3 px-5 pb-3 pt-4 sm:px-6">
              {urgentes.length > 0 ? (
                <span className="grid size-9 place-items-center rounded-xl bg-risco-suave text-risco"><Siren aria-hidden className="size-4" /></span>
              ) : (
                <span className="grid size-9 place-items-center rounded-xl bg-ok-suave text-ok"><CheckCircle2 aria-hidden className="size-4" /></span>
              )}
              <div>
                <h2 className="text-base font-semibold tracking-tight text-tinta">Precisa de atenção</h2>
                <p className="text-[13px] text-tinta-3">
                  {urgentes.length > 0 ? `${urgentes.length} ${urgentes.length === 1 ? "item de prioridade alta" : "itens de prioridade alta"} neste envio` : "Nada urgente neste envio."}
                </p>
              </div>
            </div>
            {urgentes.length > 0 && (
              <div className="px-5 pb-5 sm:px-6">
                <ListaUrgentes urgentes={urgentes} nomeTipo={NOME_TIPO} />
              </div>
            )}
          </Cartao>

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            {relatorios.map((r) => (
              <CartaoRelatorio key={r.id} r={r} serie={series.get(r.tipo) ?? []} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function CartaoRelatorio({ r, serie }: { r: RelatorioMuse; serie: PontoSerie[] }) {
  const itens = ordenarItens(r.itens);
  const tela = TELA_DO_TIPO[r.tipo];
  const prioridades = contarPrioridades(itens);
  const temPrioridade = prioridades.alta + prioridades.media + prioridades.baixa > 0;
  const tendencia = COM_TENDENCIA.has(r.tipo) && serie.length >= 2;
  const categorias = r.tipo === "email" ? contarPorCategoria(itens).map((c) => ({ nome: nomeCategoriaEmail(c.categoria), total: c.total })) : [];
  const largo = tendencia;
  const comparacao = compararItens(itens);

  return (
    <Cartao id={r.tipo} className={`scroll-mt-24 overflow-hidden ${largo ? "xl:col-span-2" : ""}`}>
      <header className="flex items-start justify-between gap-3 px-5 pb-2 pt-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <IconeTipo tipo={r.tipo} tamanho="lg" />
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-tinta">{NOME_TIPO[r.tipo]}</h2>
            <p className="text-[13px] text-tinta-3">Recebido em {dataHora(r.atualizadoEm)}</p>
          </div>
        </div>
        {r.lido ? <Etiqueta tom="ok">Lido</Etiqueta> : <Etiqueta tom="info">Novo</Etiqueta>}
      </header>

      <div className="flex flex-col gap-4 px-5 pb-5 pt-2 sm:px-6">
        <p className="border-l-[3px] pl-3 text-[15px] leading-relaxed text-tinta" style={{ borderColor: COR_TIPO[r.tipo] }}>
          {r.resumo}
        </p>

        {largo ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <PainelMetricas metricas={r.metricas} serie={serie} cor={COR_TIPO[r.tipo]} />
            <TendenciaMuse
              titulo="Últimos envios"
              cor={COR_TIPO[r.tipo]}
              pontos={serie}
              metricas={Object.keys(r.metricas).map((chave) => ({ chave, nome: nomeMetrica(chave), reais: metricaEmReais(chave) }))}
            />
          </div>
        ) : (
          <PainelMetricas metricas={r.metricas} serie={serie} cor={COR_TIPO[r.tipo]} />
        )}

        {comparacao && (
          <div className="rounded-xl border border-areia p-3.5">
            <BarrasCategorias titulo={comparacao.titulo} dados={comparacao.dados} cor={COR_TIPO[r.tipo]} formatar={comparacao.formatar} />
          </div>
        )}

        {(categorias.length > 0 || temPrioridade) && (
          <div className="grid grid-cols-1 gap-4 rounded-xl border border-areia p-3.5 sm:grid-cols-2">
            {categorias.length > 0 && <BarrasCategorias titulo="E-mails por assunto" dados={categorias} cor={COR_TIPO[r.tipo]} />}
            {temPrioridade && (
              <div className="flex flex-col gap-2">
                <p className="text-xs font-medium text-tinta-3">Prioridade dos itens</p>
                <BarraPrioridades contagem={prioridades} />
              </div>
            )}
          </div>
        )}

        {itens.length > 0 && (
          <ul className="flex flex-col divide-y divide-areia border-t border-areia">
            {itens.map((item, i) => (
              <LinhaItem key={i} item={item} nomeCategoria={r.tipo === "email" ? nomeCategoriaEmail : undefined} />
            ))}
          </ul>
        )}

        {tela && itens.length > 0 && (
          <div>
            <BotaoLink href={tela.href} variante="secundario">
              {tela.rotulo}
              <ArrowRight aria-hidden className="size-4" />
            </BotaoLink>
          </div>
        )}
      </div>
    </Cartao>
  );
}

/**
 * Quando dois ou mais itens trazem a mesma métrica (ex.: alcance do Instagram e do Facebook,
 * gasto de cada campanha), mostra a comparação em barras.
 */
function compararItens(itens: RelatorioMuse["itens"]) {
  const comMetricas = itens.filter((i) => i.metricas && Object.keys(i.metricas).length > 0);
  if (comMetricas.length < 2) return null;
  const chave = Object.keys(comMetricas[0]!.metricas!).find((k) => comMetricas.filter((i) => typeof i.metricas![k] === "number").length >= 2);
  if (!chave) return null;
  const dados = comMetricas
    .filter((i) => typeof i.metricas![chave] === "number")
    .map((i) => ({ nome: i.titulo, total: i.metricas![chave]! }))
    .sort((a, b) => b.total - a.total);
  return { titulo: `${nomeMetrica(chave)} por item`, dados, formatar: (v: number) => valorMetrica(chave, v) };
}
