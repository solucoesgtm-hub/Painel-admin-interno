// Peças de tela dos relatórios da Muse, usadas em Relatórios, E-mail e Posts.
import Link from "next/link";
import { AlertTriangle, CircleDot, ExternalLink, type LucideIcon } from "lucide-react";
import { cn, Etiqueta, type Tom } from "@/components/ui/base";
import { dataCurta, dataHora } from "@/lib/formato";
import { NOME_PRIORIDADE, nomeMetrica, valorMetrica, type EdicaoMuse, type ItemMuse, type PrioridadeMuse } from "@/lib/regras/muse";
import { BotaoCopiar } from "./copiar";

const TOM_PRIORIDADE: Record<PrioridadeMuse, Tom> = { alta: "risco", media: "alerta", baixa: "neutro" };
const ICONE_PRIORIDADE: Record<PrioridadeMuse, LucideIcon> = { alta: AlertTriangle, media: CircleDot, baixa: CircleDot };

export function EtiquetaPrioridade({ p }: { p: PrioridadeMuse }) {
  return (
    <Etiqueta tom={TOM_PRIORIDADE[p]} icone={ICONE_PRIORIDADE[p]}>
      Prioridade {NOME_PRIORIDADE[p].toLowerCase()}
    </Etiqueta>
  );
}

export function ListaMetricas({ metricas, compacta = false }: { metricas: [string, number][]; compacta?: boolean }) {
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

/** Título do item: vira link externo quando a Muse mandou um endereço https. */
export function TituloItem({ item }: { item: Pick<ItemMuse, "titulo" | "link"> }) {
  if (!item.link) return <>{item.titulo}</>;
  return (
    <a href={item.link} target="_blank" rel="noopener noreferrer" className="underline decoration-areia-2 underline-offset-4 hover:decoration-tinta-3">
      {item.titulo}
      <ExternalLink aria-hidden className="ml-1 inline size-3.5 align-[-2px]" />
      <span className="sr-only"> (abre em nova aba)</span>
    </a>
  );
}

export function Rascunho({ texto, rotulo = "Ver rascunho sugerido" }: { texto: string; rotulo?: string }) {
  return (
    <details className="rounded-md border border-areia bg-superficie-2/60">
      <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium text-tinta-2 hover:text-tinta">{rotulo}</summary>
      <div className="flex flex-col gap-3 border-t border-areia px-3 py-3">
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-tinta">{texto}</p>
        <div>
          <BotaoCopiar texto={texto} />
        </div>
      </div>
    </details>
  );
}

export function LinhaItem({ item, nomeCategoria = (c) => c }: { item: ItemMuse; nomeCategoria?: (c: string) => string }) {
  const metricas = item.metricas ? Object.entries(item.metricas) : [];
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-medium text-tinta">
          <TituloItem item={item} />
        </p>
        <div className="flex flex-wrap gap-1.5">
          {item.prioridade && <EtiquetaPrioridade p={item.prioridade} />}
          {item.categoria && <Etiqueta tom="neutro">{nomeCategoria(item.categoria)}</Etiqueta>}
          {item.status && <Etiqueta tom="info">{item.status}</Etiqueta>}
        </div>
      </div>
      {item.resumo && <p className="text-sm leading-relaxed text-tinta-2">{item.resumo}</p>}
      {item.quando && <p className="text-xs text-tinta-3">{dataHora(item.quando)}</p>}
      {metricas.length > 0 && <ListaMetricas metricas={metricas} compacta />}
      {item.rascunho && <Rascunho texto={item.rascunho} />}
    </li>
  );
}

/** Linha de botões com os envios (data + turno); o selecionado fica em azul. */
export function SeletorEnvios({ edicoes, atual, href }: { edicoes: Pick<EdicaoMuse, "data" | "turno" | "naoLidos">[]; atual: { data: string; turno: string }; href: string }) {
  return (
    <nav aria-label="Envios da Muse" className="-mx-1 overflow-x-auto px-1 pb-1">
      <ul className="flex gap-2">
        {edicoes.map((e) => {
          const sel = e.data === atual.data && e.turno === atual.turno;
          return (
            <li key={`${e.data}-${e.turno}`} className="shrink-0">
              <Link
                href={`${href}?data=${e.data}&turno=${e.turno}`}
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
  );
}
