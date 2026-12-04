// Peças visuais dos relatórios da Muse: blocos por tipo, números com variação e minigráfico,
// barra de prioridades e barras por categoria. Tudo em SVG/CSS no servidor, sem JavaScript no celular.
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, CalendarClock, CheckCircle2, Equal, Lightbulb, Mail, Megaphone, type LucideIcon } from "lucide-react";
import { cn } from "@/components/ui/base";
import {
  nomeMetrica,
  textoVariacao,
  valorMetrica,
  variacaoMetrica,
  type ItemMuse,
  type PontoSerie,
  type TipoMuse,
  type Variacao,
} from "@/lib/regras/muse";
import { TituloItem } from "./itens";

export const ICONE_TIPO: Record<TipoMuse, LucideIcon> = {
  email: Mail,
  postagens: CalendarClock,
  redes: BarChart3,
  anuncios: Megaphone,
  sugestoes: Lightbulb,
};
/** Cor de identidade de cada tipo (paleta dos gráficos, validada para daltonismo). Sempre acompanhada de ícone e nome. */
export const COR_TIPO: Record<TipoMuse, string> = {
  email: "var(--c-serie-1)",
  postagens: "var(--c-serie-4)",
  redes: "var(--c-serie-3)",
  anuncios: "var(--c-serie-2)",
  sugestoes: "var(--c-azul-escuro)",
};

export function IconeTipo({ tipo, tamanho = "md" }: { tipo: TipoMuse; tamanho?: "md" | "lg" }) {
  const Icone = ICONE_TIPO[tipo];
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-xl", tamanho === "lg" ? "size-11" : "size-9")}
      style={{ background: `color-mix(in srgb, ${COR_TIPO[tipo]} 16%, transparent)`, color: COR_TIPO[tipo] }}
    >
      <Icone className={tamanho === "lg" ? "size-5" : "size-4"} />
    </span>
  );
}

/* ---------------- Minigráfico ---------------- */
export function Minigrafico({ valores, cor = "var(--c-serie-1)", className }: { valores: number[]; cor?: string; className?: string }) {
  if (valores.length < 2) return null;
  const L = 120;
  const A = 32;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const faixa = max - min || 1;
  const pts = valores.map((v, i) => [(i / (valores.length - 1)) * (L - 6) + 3, A - 4 - ((v - min) / faixa) * (A - 8)] as const);
  const linha = pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const ultimo = pts[pts.length - 1]!;
  return (
    <svg viewBox={`0 0 ${L} ${A}`} preserveAspectRatio="none" aria-hidden className={cn("h-8 w-full overflow-visible", className)}>
      <polygon points={`${pts[0]![0]},${A} ${linha} ${ultimo[0]},${A}`} fill={cor} opacity={0.12} />
      <polyline points={linha} fill="none" stroke={cor} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={ultimo[0]} cy={ultimo[1]} r={3} fill={cor} />
    </svg>
  );
}

/* ---------------- Variação contra o envio anterior ---------------- */
const ESTILO_VARIACAO: Record<Variacao["sentido"], { classe: string; nome: string }> = {
  melhor: { classe: "bg-ok-suave text-ok", nome: "melhorou" },
  pior: { classe: "bg-risco-suave text-risco", nome: "piorou" },
  neutro: { classe: "bg-superficie-2 text-tinta-2", nome: "mudou" },
  igual: { classe: "bg-superficie-2 text-tinta-3", nome: "igual" },
};

export function SeloVariacao({ chave, v }: { chave: string; v: Variacao }) {
  const Icone = v.sentido === "igual" ? Equal : v.diferenca > 0 ? ArrowUpRight : ArrowDownRight;
  const e = ESTILO_VARIACAO[v.sentido];
  return (
    <span
      className={cn("numeros inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold", e.classe)}
      title={`Envio anterior: ${valorMetrica(chave, v.anterior)}`}
    >
      <Icone aria-hidden className="size-3" />
      {textoVariacao(chave, v)}
      <span className="sr-only"> ({e.nome} em relação ao envio anterior, que foi {valorMetrica(chave, v.anterior)})</span>
    </span>
  );
}

/** Grade de números: valor grande, variação contra o envio anterior e minigráfico dos últimos envios. */
export function PainelMetricas({ metricas, serie, cor }: { metricas: Record<string, number>; serie: PontoSerie[]; cor: string }) {
  const chaves = Object.keys(metricas);
  if (chaves.length === 0) return null;
  const anterior = serie.length >= 2 ? serie[serie.length - 2]!.metricas : undefined;
  return (
    <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))]">
      {chaves.map((chave) => {
        const valor = metricas[chave]!;
        const v = variacaoMetrica(chave, valor, anterior?.[chave]);
        const valores = serie.map((p) => p.metricas[chave]).filter((x): x is number => typeof x === "number");
        return (
          <div key={chave} className="flex flex-col gap-1 rounded-xl bg-superficie-2 px-3 pb-2 pt-2.5 ring-1 ring-inset ring-areia">
            <dt className="truncate text-xs font-medium text-tinta-3">{nomeMetrica(chave)}</dt>
            <dd className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
              <span className="numeros text-xl font-semibold tracking-tight text-tinta">{valorMetrica(chave, valor)}</span>
              {v && <SeloVariacao chave={chave} v={v} />}
            </dd>
            <dd>
              {valores.length >= 2 ? (
                <Minigrafico valores={valores} cor={cor} />
              ) : (
                <span className="block h-8 pt-2 text-[11px] text-tinta-3">Sem histórico ainda</span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/* ---------------- Prioridades ---------------- */
export function BarraPrioridades({ contagem }: { contagem: { alta: number; media: number; baixa: number; sem: number } }) {
  const partes = [
    { chave: "alta", nome: "Alta", total: contagem.alta, cor: "var(--c-risco)" },
    { chave: "media", nome: "Média", total: contagem.media, cor: "var(--c-serie-4)" },
    { chave: "baixa", nome: "Baixa", total: contagem.baixa, cor: "var(--c-serie-suave)" },
    { chave: "sem", nome: "Sem prioridade", total: contagem.sem, cor: "var(--c-areia-2)" },
  ].filter((p) => p.total > 0);
  const total = partes.reduce((a, p) => a + p.total, 0);
  if (total === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full" aria-hidden>
        {partes.map((p) => (
          <span key={p.chave} style={{ flexGrow: p.total, background: p.cor }} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-tinta-2" aria-label="Itens por prioridade">
        {partes.map((p) => (
          <li key={p.chave} className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full" style={{ background: p.cor }} />
            {p.nome}: <span className="numeros font-semibold text-tinta">{p.total}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- Barras por categoria ---------------- */
export function BarrasCategorias({
  dados,
  cor = "var(--c-serie-1)",
  titulo,
  formatar = (v: number) => String(v),
}: {
  dados: { nome: string; total: number }[];
  cor?: string;
  titulo: string;
  formatar?: (v: number) => string;
}) {
  if (dados.length === 0) return null;
  const max = Math.max(...dados.map((d) => d.total));
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-xs font-medium text-tinta-3">{titulo}</figcaption>
      <ul className="flex flex-col gap-1.5">
        {dados.map((d) => (
          <li key={d.nome} className="grid grid-cols-[minmax(0,6.5rem)_1fr_auto] items-center gap-2 text-sm sm:grid-cols-[minmax(0,13rem)_1fr_auto]">
            <span className="truncate text-tinta-2" title={d.nome}>{d.nome}</span>
            <span className="h-2 overflow-hidden rounded-full bg-superficie-2" aria-hidden>
              <span className="block h-full rounded-full" style={{ width: `${(d.total / max) * 100}%`, background: cor }} />
            </span>
            <span className="numeros min-w-8 text-right font-semibold text-tinta">{formatar(d.total)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/* ---------------- Blocos do envio (visão geral) ---------------- */
export type ResumoTipo = { tipo: TipoMuse; nome: string; chegou: boolean; lido: boolean; itens: number; urgentes: number; destaque: string | null };

export function BlocosEnvio({ blocos }: { blocos: ResumoTipo[] }) {
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
      {blocos.map((b) => (
        <li key={b.tipo} className={cn(b.tipo === "sugestoes" && "col-span-2 sm:col-span-1")}>
          <Bloco
            href={b.chegou ? `#${b.tipo}` : undefined}
            className={cn(
              "flex h-full min-h-11 flex-col gap-2 rounded-2xl border border-areia bg-superficie p-3.5 transition-[border-color,transform] duration-200",
              b.chegou ? "hover:-translate-y-0.5 hover:border-areia-2" : "opacity-60",
            )}
          >
            <span className="flex items-center justify-between gap-2">
              <IconeTipo tipo={b.tipo} />
              {!b.chegou ? (
                <span className="text-[11px] font-medium text-tinta-3">Não chegou</span>
              ) : b.lido ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ok"><CheckCircle2 aria-hidden className="size-3.5" />Lido</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-azul-escuro"><span aria-hidden className="size-1.5 rounded-full bg-azul-escuro" />Novo</span>
              )}
            </span>
            <span className="text-sm font-semibold leading-tight text-tinta">{b.nome}</span>
            {b.chegou && (
              <span className="flex flex-wrap items-baseline gap-x-2 text-xs text-tinta-3">
                {b.destaque ? <span className="numeros text-base font-semibold text-tinta">{b.destaque}</span> : <span><span className="numeros text-base font-semibold text-tinta">{b.itens}</span> {b.itens === 1 ? "item" : "itens"}</span>}
                {b.urgentes > 0 && <span className="font-medium text-risco">{b.urgentes} {b.urgentes === 1 ? "urgente" : "urgentes"}</span>}
              </span>
            )}
          </Bloco>
        </li>
      ))}
    </ul>
  );
}

/** Bloco clicável quando o relatório chegou; sem link quando não chegou. */
function Bloco({ href, className, children }: { href?: string; className: string; children: React.ReactNode }) {
  return href ? <a href={href} className={className}>{children}</a> : <div className={className}>{children}</div>;
}

/* ---------------- Precisa de atenção ---------------- */
export function ListaUrgentes({ urgentes, nomeTipo }: { urgentes: { tipo: TipoMuse; item: ItemMuse }[]; nomeTipo: Record<TipoMuse, string> }) {
  return (
    <ul className="flex flex-col gap-2">
      {urgentes.map(({ tipo, item }, i) => (
        <li key={`${tipo}-${i}`} className="flex items-start gap-3 rounded-xl border-l-[3px] border-risco bg-risco-suave/60 px-3.5 py-3">
          <IconeTipo tipo={tipo} />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-tinta-3">{nomeTipo[tipo]}</p>
            <p className="font-medium text-tinta"><TituloItem item={item} /></p>
            {item.resumo && <p className="mt-0.5 text-sm text-tinta-2">{item.resumo}</p>}
          </div>
          <Link href={`#${tipo}`} className="-my-1 grid size-11 shrink-0 place-items-center rounded-full text-tinta-3 hover:bg-superficie-2 hover:text-tinta" aria-label={`Ver em ${nomeTipo[tipo]}`}>
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
