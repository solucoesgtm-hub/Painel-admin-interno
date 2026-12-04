import type { Metadata } from "next";
import { ArrowRight, BarChart3, CalendarClock, Lightbulb, Mail, Megaphone, Newspaper, type LucideIcon } from "lucide-react";
import { Aviso, BotaoLink, CabecalhoPagina, Cartao, EstadoVazio, Etiqueta } from "@/components/ui/base";
import { LinhaItem, ListaMetricas, SeletorEnvios } from "@/components/muse/itens";
import { dataHora, diaSemana, data as formatarData } from "@/lib/formato";
import { escolherEdicao, NOME_TIPO, NOME_TURNO, ordenarItens, ordenarRelatorios, tiposFaltando, type RelatorioMuse, type TipoMuse } from "@/lib/regras/muse";
import { listarEdicoesMuse, listarRelatoriosMuse } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";
import { BotaoMarcarLido } from "./interacoes";

export const metadata: Metadata = { title: "Relatórios da Muse" };

const ICONE_TIPO: Record<TipoMuse, LucideIcon> = {
  email: Mail,
  postagens: CalendarClock,
  redes: BarChart3,
  anuncios: Megaphone,
  sugestoes: Lightbulb,
};
/** E-mail e sugestões têm tela própria, com mais detalhes e ações. */
const TELA_DO_TIPO: Partial<Record<TipoMuse, { href: string; rotulo: string }>> = {
  email: { href: "/email", rotulo: "Abrir em E-mail" },
  sugestoes: { href: "/posts", rotulo: "Aprovar em Posts" },
};

export default async function PaginaMuse({ searchParams }: { searchParams: Promise<{ data?: string; turno?: string }> }) {
  await exigirSocio();
  const [edicoes, pedido] = await Promise.all([listarEdicoesMuse(), searchParams]);
  const atual = escolherEdicao(edicoes, pedido);
  const relatorios = atual ? ordenarRelatorios(await listarRelatoriosMuse(atual.data, atual.turno)) : [];
  const faltando = atual ? tiposFaltando(relatorios) : [];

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

          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-tinta-3">
            <span className="font-medium text-tinta">
              {diaSemana(atual.data)}, {formatarData(atual.data)} · {NOME_TURNO[atual.turno]}
            </span>
            {atual.naoLidos > 0 ? (
              <Etiqueta tom="info">
                {atual.naoLidos} de {atual.total} sem leitura
              </Etiqueta>
            ) : (
              <Etiqueta tom="ok">Tudo lido</Etiqueta>
            )}
          </div>

          {faltando.length > 0 && (
            <Aviso tom="alerta" titulo="Faltam relatórios neste envio">
              Não chegaram: {faltando.map((t) => NOME_TIPO[t]).join(", ")}. A Muse deve mandar todos os tipos, mesmo sem novidade.
            </Aviso>
          )}

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
            {relatorios.map((r) => (
              <CartaoRelatorio key={r.id} r={r} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function CartaoRelatorio({ r }: { r: RelatorioMuse }) {
  const Icone = ICONE_TIPO[r.tipo];
  const metricas = Object.entries(r.metricas);
  const itens = ordenarItens(r.itens);
  const tela = TELA_DO_TIPO[r.tipo];
  return (
    <Cartao className="overflow-hidden">
      <header className="flex items-start justify-between gap-3 border-b border-areia px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-azul-suave text-azul-escuro">
            <Icone aria-hidden className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight text-tinta">{NOME_TIPO[r.tipo]}</h2>
            <p className="text-[13px] text-tinta-3">Recebido em {dataHora(r.atualizadoEm)}</p>
          </div>
        </div>
        {r.lido ? <Etiqueta tom="ok">Lido</Etiqueta> : <Etiqueta tom="info">Novo</Etiqueta>}
      </header>

      <div className="flex flex-col gap-4 px-5 py-4 sm:px-6">
        <p className="text-[15px] leading-relaxed text-tinta-2">{r.resumo}</p>

        {metricas.length > 0 && <ListaMetricas metricas={metricas} />}

        {itens.length > 0 && (
          <ul className="flex flex-col divide-y divide-areia border-t border-areia">
            {itens.map((item, i) => (
              <LinhaItem key={i} item={item} />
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
