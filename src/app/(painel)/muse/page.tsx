import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, BarChart3, CalendarClock, CircleDot, ExternalLink, Lightbulb, Mail, Megaphone, Newspaper, type LucideIcon } from "lucide-react";
import { Aviso, CabecalhoPagina, Cartao, cn, EstadoVazio, Etiqueta, type Tom } from "@/components/ui/base";
import { dataCurta, dataHora, diaSemana, data as formatarData } from "@/lib/formato";
import {
  escolherEdicao,
  NOME_PRIORIDADE,
  NOME_TIPO,
  NOME_TURNO,
  nomeMetrica,
  ordenarItens,
  ordenarRelatorios,
  tiposFaltando,
  valorMetrica,
  type ItemMuse,
  type PrioridadeMuse,
  type RelatorioMuse,
  type TipoMuse,
} from "@/lib/regras/muse";
import { listarEdicoesMuse, listarRelatoriosMuse } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";
import { BotaoCopiar, BotaoMarcarLido } from "./interacoes";

export const metadata: Metadata = { title: "Relatórios da Muse" };

const ICONE_TIPO: Record<TipoMuse, LucideIcon> = {
  email: Mail,
  postagens: CalendarClock,
  redes: BarChart3,
  anuncios: Megaphone,
  sugestoes: Lightbulb,
};
const TOM_PRIORIDADE: Record<PrioridadeMuse, Tom> = { alta: "risco", media: "alerta", baixa: "neutro" };
const ICONE_PRIORIDADE: Record<PrioridadeMuse, LucideIcon> = { alta: AlertTriangle, media: CircleDot, baixa: CircleDot };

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
          <nav aria-label="Envios da Muse" className="-mx-1 overflow-x-auto px-1 pb-1">
            <ul className="flex gap-2">
              {edicoes.map((e) => {
                const sel = e.data === atual.data && e.turno === atual.turno;
                return (
                  <li key={`${e.data}-${e.turno}`} className="shrink-0">
                    <Link
                      href={`/muse?data=${e.data}&turno=${e.turno}`}
                      aria-current={sel ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                        sel ? "border-azul bg-azul text-white" : "border-areia-2 bg-superficie text-tinta-2 hover:text-tinta",
                      )}
                    >
                      <span>
                        {dataCurta(e.data)} · {e.turno === "manha" ? "Manhã" : "Tarde"}
                      </span>
                      {e.naoLidos > 0 && (
                        <span className={cn("rounded-full px-1.5 text-xs font-semibold", sel ? "bg-white/20 text-white" : "bg-azul-suave text-azul-escuro")}>
                          {e.naoLidos} {e.naoLidos === 1 ? "novo" : "novos"}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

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
      </div>
    </Cartao>
  );
}

function ListaMetricas({ metricas, compacta = false }: { metricas: [string, number][]; compacta?: boolean }) {
  return (
    <dl className={cn("grid gap-2", compacta ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4")}>
      {metricas.map(([chave, valor]) => (
        <div key={chave} className={cn("rounded-md bg-superficie-2", compacta ? "px-2.5 py-1.5" : "px-3 py-2")}>
          <dt className="text-xs text-tinta-3">{nomeMetrica(chave)}</dt>
          <dd className={cn("numeros font-semibold text-tinta", compacta ? "text-sm" : "text-lg")}>{valorMetrica(chave, valor)}</dd>
        </div>
      ))}
    </dl>
  );
}

function LinhaItem({ item }: { item: ItemMuse }) {
  const metricas = item.metricas ? Object.entries(item.metricas) : [];
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-medium text-tinta">
          {item.link ? (
            <a href={item.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline decoration-areia-2 underline-offset-4 hover:decoration-tinta-3">
              {item.titulo}
              <ExternalLink aria-hidden className="size-3.5 shrink-0" />
              <span className="sr-only">(abre em nova aba)</span>
            </a>
          ) : (
            item.titulo
          )}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {item.prioridade && (
            <Etiqueta tom={TOM_PRIORIDADE[item.prioridade]} icone={ICONE_PRIORIDADE[item.prioridade]}>
              Prioridade {NOME_PRIORIDADE[item.prioridade].toLowerCase()}
            </Etiqueta>
          )}
          {item.categoria && <Etiqueta tom="neutro">{item.categoria}</Etiqueta>}
          {item.status && <Etiqueta tom="info">{item.status}</Etiqueta>}
        </div>
      </div>
      {item.resumo && <p className="text-sm leading-relaxed text-tinta-2">{item.resumo}</p>}
      {item.quando && <p className="text-xs text-tinta-3">{dataHora(item.quando)}</p>}
      {metricas.length > 0 && <ListaMetricas metricas={metricas} compacta />}
      {item.rascunho && (
        <details className="group rounded-md border border-areia bg-superficie-2/60">
          <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium text-tinta-2 hover:text-tinta">Ver rascunho sugerido</summary>
          <div className="flex flex-col gap-3 border-t border-areia px-3 py-3">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-tinta">{item.rascunho}</p>
            <div>
              <BotaoCopiar texto={item.rascunho} />
            </div>
          </div>
        </details>
      )}
    </li>
  );
}
