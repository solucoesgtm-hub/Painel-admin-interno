"use client";
// Sugestões de post da Muse: aprovar (com revisão do texto, rede, data e turno) ou descartar.
// Também cria um post do zero e tira da fila o que ainda não foi publicado.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarCheck, Check, Lightbulb, Plus, Trash2, X } from "lucide-react";
import { AreaTexto, Botao, Campo, Cartao, CabecalhoCartao, EstadoVazio, Entrada, Etiqueta, Selecao } from "@/components/ui/base";
import { Modal } from "@/components/ui/modal";
import { useConfirmar } from "@/components/ui/confirmar";
import { useAviso } from "@/components/ui/toast";
import { EtiquetaPrioridade, Rascunho, TituloItem } from "@/components/muse/itens";
import { dataCurta, dataHora, hojeISO, somarDias } from "@/lib/formato";
import { NOME_REDE, NOME_TIPO_MIDIA, NOME_TURNO, REDES_POST, TIPOS_MIDIA, TURNOS_MUSE, type RedePost, type SugestaoPost, type TurnoMuse } from "@/lib/regras/muse";
import { acaoAprovarPost, acaoCancelarPost, acaoDescartarSugestao } from "./acoes";

type Destinos = Partial<Record<RedePost, string>>;
type Formulario = { sugestao: SugestaoPost | null };

/** Data e turno sugeridos: o "quando" da Muse se for futuro; senão amanhã de manhã. */
function quandoPadrao(quando: string | null): { data: string; turno: TurnoMuse } {
  const hoje = hojeISO();
  if (quando) {
    const d = new Date(quando);
    const dia = hojeISO(d);
    const h = Number(d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }));
    if (dia >= hoje) return { data: dia, turno: h < 13 ? "manha" : "tarde" };
  }
  return { data: somarDias(hoje, 1), turno: "manha" };
}

export function QuadroSugestoes({ sugestoes, destinos }: { sugestoes: SugestaoPost[]; destinos: Destinos }) {
  const [form, setForm] = useState<Formulario | null>(null);
  return (
    <Cartao className="overflow-hidden">
      <CabecalhoCartao
        titulo="Sugestões da Muse"
        descricao="Revise o texto, escolha onde e quando publicar e aprove. A Muse publica no turno escolhido."
        acao={
          <Botao variante="secundario" icone={Plus} onClick={() => setForm({ sugestao: null })}>
            Novo post
          </Botao>
        }
      />
      {sugestoes.length === 0 ? (
        <EstadoVazio icone={Lightbulb} titulo="Nenhuma sugestão para revisar" texto="As sugestões da Muse aparecem aqui. As já aprovadas ou descartadas saem da lista." />
      ) : (
        <ul className="flex flex-col divide-y divide-areia px-5 sm:px-6">
          {sugestoes.map((s) => (
            <CartaoSugestao key={s.chave} s={s} aoAprovar={() => setForm({ sugestao: s })} />
          ))}
        </ul>
      )}
      {form && <FormularioPost key={form.sugestao?.chave ?? "novo"} sugestao={form.sugestao} destinos={destinos} aoFechar={() => setForm(null)} />}
    </Cartao>
  );
}

function CartaoSugestao({ s, aoAprovar }: { s: SugestaoPost; aoAprovar: () => void }) {
  const avisar = useAviso();
  const router = useRouter();
  const [descartando, iniciar] = useTransition();
  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-medium text-tinta">
          <TituloItem item={s.item} />
        </p>
        <div className="flex flex-wrap gap-1.5">
          {s.item.prioridade && <EtiquetaPrioridade p={s.item.prioridade} />}
          {s.rede && <Etiqueta tom="neutro">{NOME_REDE[s.rede]}</Etiqueta>}
        </div>
      </div>
      {s.item.resumo && <p className="text-sm leading-relaxed text-tinta-2">{s.item.resumo}</p>}
      <p className="text-xs text-tinta-3">
        Sugerida no envio de {dataCurta(s.data)}, {NOME_TURNO[s.turno].toLowerCase()}
        {s.item.quando ? ` · para ${dataHora(s.item.quando)}` : ""}
      </p>
      {s.item.rascunho && <Rascunho texto={s.item.rascunho} rotulo="Ver texto sugerido" />}
      <div className="flex flex-wrap gap-2 pt-1">
        <Botao icone={Check} onClick={aoAprovar}>
          Revisar e aprovar
        </Botao>
        <Botao
          variante="fantasma"
          icone={X}
          disabled={descartando}
          onClick={() =>
            iniciar(async () => {
              const r = await acaoDescartarSugestao({ sugestao: s.chave, titulo: s.item.titulo });
              if (!r.ok) return avisar({ tom: "risco", texto: r.mensagem });
              avisar({ tom: "ok", texto: "Sugestão descartada" });
              router.refresh();
            })
          }
        >
          {descartando ? "Descartando…" : "Descartar"}
        </Botao>
      </div>
    </li>
  );
}

function FormularioPost({ sugestao, destinos, aoFechar }: { sugestao: SugestaoPost | null; destinos: Destinos; aoFechar: () => void }) {
  const avisar = useAviso();
  const router = useRouter();
  const [salvando, iniciar] = useTransition();
  const inicial = quandoPadrao(sugestao?.item.quando ?? null);
  const redeInicial: RedePost = sugestao?.rede ?? "instagram";
  const [rede, setRede] = useState<RedePost>(redeInicial);
  const [destino, setDestino] = useState(destinos[redeInicial] ?? "");
  const [erros, setErros] = useState<Record<string, string>>({});

  function trocarRede(nova: RedePost) {
    if (!destino.trim() || destino === destinos[rede]) setDestino(destinos[nova] ?? "");
    setRede(nova);
  }

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const dados = {
      sugestao: sugestao?.chave,
      rede,
      destino,
      texto: f.get("texto"),
      midiaUrl: f.get("midiaUrl"),
      tipoMidia: f.get("tipoMidia"),
      data: f.get("data"),
      turno: f.get("turno"),
    };
    iniciar(async () => {
      const r = await acaoAprovarPost(dados);
      if (!r.ok) {
        setErros(r.erros ?? {});
        return avisar({ tom: "risco", texto: r.mensagem });
      }
      avisar({ tom: "ok", texto: "Post aprovado: a Muse publica no turno escolhido" });
      aoFechar();
      router.refresh();
    });
  }

  const erro = (campo: string) => (erros[campo] ? { "aria-invalid": true, "aria-describedby": `${campo}-erro` } : {});

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={sugestao ? "Revisar e aprovar" : "Novo post"}
      descricao={sugestao ? sugestao.item.titulo : "Escreva o post. A Muse publica na data e no turno escolhidos."}
      largura="lg"
      rodape={
        <>
          <Botao type="button" variante="secundario" onClick={aoFechar} disabled={salvando}>
            Cancelar
          </Botao>
          <Botao type="submit" form="form-post" icone={CalendarCheck} disabled={salvando} aria-busy={salvando}>
            {salvando ? "Aprovando…" : "Aprovar e pôr na fila"}
          </Botao>
        </>
      }
    >
      <form id="form-post" onSubmit={enviar} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Campo rotulo="Rede" id="rede" erro={erros.rede}>
          <Selecao id="rede" value={rede} onChange={(e) => trocarRede(e.target.value as RedePost)} {...erro("rede")}>
            {REDES_POST.map((r) => (
              <option key={r} value={r}>
                {NOME_REDE[r]}
              </option>
            ))}
          </Selecao>
        </Campo>
        <Campo rotulo="Onde publicar" id="destino" erro={erros.destino} ajuda="@ do Instagram, página ou grupo do Facebook.">
          <Entrada id="destino" value={destino} onChange={(e) => setDestino(e.target.value)} maxLength={120} autoComplete="off" {...erro("destino")} />
        </Campo>
        <Campo rotulo="Data" id="data" erro={erros.data}>
          <Entrada id="data" name="data" type="date" min={hojeISO()} defaultValue={inicial.data} {...erro("data")} />
        </Campo>
        <Campo rotulo="Turno" id="turno" erro={erros.turno} ajuda="A Muse publica às 9h ou às 16h.">
          <Selecao id="turno" name="turno" defaultValue={inicial.turno} {...erro("turno")}>
            {TURNOS_MUSE.map((t) => (
              <option key={t} value={t}>
                {NOME_TURNO[t]}
              </option>
            ))}
          </Selecao>
        </Campo>
        <Campo rotulo="Texto do post" id="texto" erro={erros.texto} className="sm:col-span-2">
          <AreaTexto id="texto" name="texto" rows={7} maxLength={3000} defaultValue={sugestao?.item.rascunho ?? ""} {...erro("texto")} />
        </Campo>
        <Campo rotulo="Link da mídia (opcional)" id="midiaUrl" erro={erros.midiaUrl} ajuda="Imagem ou vídeo já hospedado, começando com https://">
          <Entrada id="midiaUrl" name="midiaUrl" type="url" inputMode="url" defaultValue={sugestao?.item.link ?? ""} {...erro("midiaUrl")} />
        </Campo>
        <Campo rotulo="Tipo de mídia (opcional)" id="tipoMidia" erro={erros.tipoMidia}>
          <Selecao id="tipoMidia" name="tipoMidia" defaultValue="" {...erro("tipoMidia")}>
            <option value="">Sem mídia ou não sei</option>
            {TIPOS_MIDIA.map((t) => (
              <option key={t} value={t}>
                {NOME_TIPO_MIDIA[t]}
              </option>
            ))}
          </Selecao>
        </Campo>
      </form>
    </Modal>
  );
}

export function BotaoTirarDaFila({ id, nome }: { id: string; nome: string }) {
  const avisar = useAviso();
  const router = useRouter();
  const confirmar = useConfirmar();
  return (
    <Botao
      variante="fantasma"
      icone={Trash2}
      onClick={async () => {
        const ok = await confirmar({
          titulo: "Tirar da fila?",
          descricao: "A Muse não vai publicar este post. Se quiser publicar depois, crie de novo em Novo post.",
          rotulo: "Tirar da fila",
          pendente: "Tirando…",
          acao: async () => {
            const r = await acaoCancelarPost({ id, nome });
            if (!r.ok) throw new Error(r.mensagem);
          },
        });
        if (!ok) return;
        avisar({ tom: "ok", texto: "Post tirado da fila" });
        router.refresh();
      }}
    >
      Tirar da fila
    </Botao>
  );
}
