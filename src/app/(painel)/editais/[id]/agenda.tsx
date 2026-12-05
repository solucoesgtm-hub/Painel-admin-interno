"use client";
// Leva o prazo e as etapas do cronograma para a Agenda (Google Agenda quando estiver ligado).
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CalendarCheck2, CalendarPlus } from "lucide-react";
import { Botao, Campo, Selecao } from "@/components/ui/base";
import { Modal } from "@/components/ui/modal";
import { useAviso } from "@/components/ui/toast";
import { data as fmtData, dataHora } from "@/lib/formato";
import { chaveData, type DataAgenda } from "@/lib/regras/analise-edital";
import { acaoPorNaAgenda } from "../acoes";

export function BotaoAgenda({
  id,
  datas,
  socios,
  socioAtualId,
  agendaEm,
}: {
  id: string;
  datas: DataAgenda[];
  socios: { id: string; nome: string }[];
  socioAtualId: string;
  agendaEm: string | null;
}) {
  const avisar = useAviso();
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [marcadas, setMarcadas] = useState<string[]>(() => datas.map(chaveData));
  const [responsavel, setResponsavel] = useState(socioAtualId);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  if (datas.length === 0) return null;

  const salvar = () =>
    iniciar(async () => {
      setErro(null);
      const r = await acaoPorNaAgenda({ id, socioId: responsavel, datas: marcadas });
      if (!r.ok) return setErro(r.mensagem);
      avisar({ tom: "ok", texto: `${r.criados} ${r.criados === 1 ? "data foi" : "datas foram"} para a Agenda` });
      setAberto(false);
      router.refresh();
    });

  return (
    <>
      <Botao variante="secundario" icone={agendaEm ? CalendarCheck2 : CalendarPlus} onClick={() => setAberto(true)}>
        {agendaEm ? "Na Agenda" : "Pôr na Agenda"}
      </Botao>
      <Modal
        aberto={aberto}
        aoFechar={() => setAberto(false)}
        titulo="Pôr datas na Agenda"
        descricao={agendaEm ? `As datas já foram lançadas em ${dataHora(agendaEm)}. Lançar de novo cria eventos repetidos.` : "Cada data vira um evento às 9h, com o link da ficha do edital."}
        rodape={
          <>
            <Botao variante="fantasma" onClick={() => setAberto(false)} disabled={salvando}>
              Cancelar
            </Botao>
            <Botao icone={CalendarPlus} onClick={salvar} disabled={salvando || marcadas.length === 0}>
              {salvando ? "Lançando…" : `Lançar ${marcadas.length} ${marcadas.length === 1 ? "data" : "datas"}`}
            </Botao>
          </>
        }
      >
        <fieldset className="space-y-1">
          <legend className="mb-2 text-sm font-medium text-tinta">Datas</legend>
          {datas.map((d) => {
            const chave = chaveData(d);
            return (
              <label key={chave} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-superficie-2">
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0 accent-azul"
                  checked={marcadas.includes(chave)}
                  onChange={(e) => setMarcadas((m) => (e.target.checked ? [...m, chave] : m.filter((x) => x !== chave)))}
                />
                <span className="text-sm">
                  <span className="numeros font-semibold text-tinta">{fmtData(d.data)}</span>
                  <span className="block text-tinta-2">{d.titulo}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
        <Campo id="responsavel-edital" rotulo="Responsável" className="mt-4">
          <Selecao id="responsavel-edital" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
            {socios.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </Selecao>
        </Campo>
        {erro && (
          <p role="alert" className="mt-3 text-sm text-risco">
            {erro}
          </p>
        )}
      </Modal>
    </>
  );
}
