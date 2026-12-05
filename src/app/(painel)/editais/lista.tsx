"use client";
// Lista de editais do radar com filtros (encaixe, tipo, fonte, busca) e o botão "Buscar agora".
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { CalendarCheck2, CalendarClock, FileSearch, RefreshCw, Search, Sparkles, Wallet } from "lucide-react";
import { Botao, Cartao, cn, EstadoVazio, Etiqueta } from "@/components/ui/base";
import { useAviso } from "@/components/ui/toast";
import { brl, data } from "@/lib/formato";
import {
  diasAtePrazo,
  NOME_ENCAIXE,
  NOME_FONTE,
  NOME_TIPO_EDITAL,
  semAcento,
  type EditalRadar,
  type Encaixe,
  type NivelEncaixe,
  type TipoEdital,
} from "@/lib/regras/radar-editais";
import { DEPOIS_DO_ENVIO } from "@/lib/regras/acompanhamento-edital";
import { acaoBuscarAgora } from "./acoes";
import { EtiquetaEncaixe, EtiquetaSituacao } from "./comum";

export type ItemLista = EditalRadar & { encaixe: Encaixe };
/** Filtro da lista: por encaixe, ou só os editais em que a GTM já se inscreveu. */
export type FiltroEncaixe = NivelEncaixe | "todos" | "inscritos";
const inscrito = (i: { situacao: ItemLista["situacao"] }) => DEPOIS_DO_ENVIO.includes(i.situacao);

export function ListaEditais({ itens, agora, encaixeInicial = "todos" }: { itens: ItemLista[]; agora: string; encaixeInicial?: FiltroEncaixe }) {
  const [encaixe, setEncaixe] = useState<FiltroEncaixe>(encaixeInicial);
  const [tipo, setTipo] = useState<TipoEdital | "todos">("todos");
  const [busca, setBusca] = useState("");
  const [verDescartados, setVerDescartados] = useState(false);

  const contagem = useMemo(() => {
    const c = { todos: 0, encaixa: 0, talvez: 0, nao: 0, inscritos: 0 };
    for (const i of itens) if (verDescartados || i.situacao !== "descartado") (c.todos++, c[i.encaixe.nivel]++, inscrito(i) && c.inscritos++);
    return c;
  }, [itens, verDescartados]);

  const tiposPresentes = [...new Set(itens.map((i) => i.tipo))];
  const termo = semAcento(busca.trim());
  const visiveis = itens.filter(
    (i) =>
      (verDescartados || i.situacao !== "descartado") &&
      (encaixe === "todos" || (encaixe === "inscritos" ? inscrito(i) : i.encaixe.nivel === encaixe)) &&
      (tipo === "todos" || i.tipo === tipo) &&
      (!termo || semAcento(`${i.titulo} ${i.resumo} ${i.orgao} ${i.tema ?? ""}`).includes(termo)),
  );
  const descartados = itens.filter((i) => i.situacao === "descartado").length;

  return (
    <Cartao className="animate-surgir overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-areia px-5 py-4 sm:px-6">
        <div role="radiogroup" aria-label="Filtrar por encaixe" className="flex flex-wrap gap-2">
          {(["todos", "encaixa", "talvez", "nao", ...(contagem.inscritos ? (["inscritos"] as const) : [])] as const).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={encaixe === n}
              onClick={() => setEncaixe(n)}
              className={cn(
                "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors",
                encaixe === n ? "border-azul bg-azul text-white" : "border-areia-2 bg-superficie text-tinta-2 hover:text-tinta",
              )}
            >
              {n === "todos" ? "Todos" : n === "inscritos" ? "Inscritos" : NOME_ENCAIXE[n]}
              <span className={cn("numeros ml-1.5", encaixe === n ? "text-white/80" : "text-tinta-3")}>{contagem[n]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Buscar edital</span>
            <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-tinta-3" />
            <input
              type="search"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por tema, palavra ou órgão"
              className="min-h-11 w-full rounded-full border border-areia-2 bg-superficie pl-10 pr-4 text-sm text-tinta placeholder:text-tinta-3 focus:border-azul focus:outline-none"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="sr-only">Tipo de edital</span>
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoEdital | "todos")}
              className="min-h-11 rounded-full border border-areia-2 bg-superficie px-4 text-sm text-tinta focus:border-azul focus:outline-none"
            >
              <option value="todos">Todos os tipos</option>
              {tiposPresentes.map((t) => (
                <option key={t} value={t}>
                  {NOME_TIPO_EDITAL[t]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {descartados > 0 && (
          <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm text-tinta-2">
            <input type="checkbox" checked={verDescartados} onChange={(e) => setVerDescartados(e.target.checked)} className="size-4 accent-azul" />
            Mostrar descartados ({descartados})
          </label>
        )}
      </div>

      {visiveis.length === 0 ? (
        <EstadoVazio
          icone={FileSearch}
          titulo={itens.length === 0 ? "Nenhum edital ainda" : "Nada com esses filtros"}
          texto={itens.length === 0 ? "Clique em Buscar agora para trazer os editais abertos da FAPES, FINEP, CNPq e BNDES. As licitações do PNCP chegam na rotina diária das 6h." : "Troque o filtro de encaixe ou limpe a busca."}
        />
      ) : (
        <ul className="divide-y divide-areia">
          {visiveis.map((e) => (
            <LinhaEdital key={e.id} e={e} agora={agora} />
          ))}
        </ul>
      )}
    </Cartao>
  );
}

function LinhaEdital({ e, agora }: { e: ItemLista; agora: string }) {
  const dias = diasAtePrazo(e.prazo, new Date(agora));
  // Depois do envio, o encaixe e o prazo de inscrição já não importam: a linha mostra o andamento.
  const depois = inscrito(e);
  const principal = depois ? null : e.encaixe.motivos[0];
  const r = e.resultado;
  const andamento = depois
    ? [
        r?.valorAprovado != null && `Aprovado: ${brl(r.valorAprovado)}`,
        r?.valorAprovado == null && r?.valorPedido != null && `Pedido: ${brl(r.valorPedido)}`,
        r?.dataResultado && e.situacao !== "reprovado" && e.situacao !== "contratado" && `Resultado previsto para ${data(r.dataResultado)}`,
        r?.dataAssinatura && e.situacao === "aprovado" && `Assinatura em ${data(r.dataAssinatura)}`,
        e.situacao === "reprovado" && r?.motivo && `Motivo: ${r.motivo.length > 90 ? `${r.motivo.slice(0, 89)}…` : r.motivo}`,
      ].filter(Boolean).join(" · ")
    : "";
  return (
    <li>
      <Link href={`/editais/${e.id}`} className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-superficie-2/60 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-grafite px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white">{NOME_FONTE[e.fonte]}</span>
          {!depois && <EtiquetaEncaixe nivel={e.encaixe.nivel} />}
          <Etiqueta tom="neutro">{NOME_TIPO_EDITAL[e.tipo]}</Etiqueta>
          {e.situacao !== "nova" && <EtiquetaSituacao situacao={e.situacao} />}
          {e.analiseEm && <Etiqueta tom="info" icone={Sparkles}>Analisado</Etiqueta>}
          {e.agendaEm && <Etiqueta tom="neutro" icone={CalendarCheck2}>Na Agenda</Etiqueta>}
          {!e.aberto && <Etiqueta tom="neutro">Saiu da lista oficial</Etiqueta>}
        </div>
        <p className="font-semibold leading-snug text-tinta">{e.titulo}</p>
        {depois && <p className="text-sm text-tinta-2">{andamento || "Registre o resultado na ficha quando o órgão responder."}</p>}
        {principal && <p className={cn("text-sm", principal.tipo === "impeditivo" ? "text-risco" : principal.tipo === "atencao" ? "text-tinta-2" : "text-ok")}>{principal.texto}</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-tinta-3">
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock aria-hidden className="size-3.5" />
            {e.prazo ? (
              <>
                {depois ? "Inscrição até" : "Até"} {data(e.prazo)}
                {!depois && dias !== null && dias >= 0 && <span className={cn("font-medium", dias <= 7 ? "text-risco" : "text-tinta-2")}>· faltam {dias} {dias === 1 ? "dia" : "dias"}</span>}
              </>
            ) : (
              "Prazo no edital"
            )}
          </span>
          {e.valor !== null && (
            <span className="inline-flex items-center gap-1.5">
              <Wallet aria-hidden className="size-3.5" />
              {brl(e.valor)} <span className="text-tinta-3">{e.valorRotulo}</span>
            </span>
          )}
          {e.tema && <span>{e.tema}</span>}
        </div>
      </Link>
    </li>
  );
}

export function BotaoBuscarAgora() {
  const avisar = useAviso();
  const router = useRouter();
  const [buscando, iniciar] = useTransition();
  return (
    <Botao
      icone={RefreshCw}
      disabled={buscando}
      className={buscando ? "[&_svg]:animate-spin" : undefined}
      onClick={() =>
        iniciar(async () => {
          const r = await acaoBuscarAgora();
          if (!r.ok) return avisar({ tom: "info", texto: r.mensagem });
          const falhas = r.resultado.filter((x) => !x.ok);
          const novos = r.resultado.reduce((a, x) => a + x.novos, 0);
          if (falhas.length) avisar({ tom: "risco", texto: `Não foi possível ler: ${falhas.map((f) => NOME_FONTE[f.fonte]).join(", ")}.` });
          else avisar({ tom: "ok", texto: novos ? `${novos} ${novos === 1 ? "edital novo" : "editais novos"}` : "Busca feita, nenhum edital novo" });
          router.refresh();
        })
      }
    >
      {buscando ? "Buscando…" : "Buscar agora"}
    </Botao>
  );
}
