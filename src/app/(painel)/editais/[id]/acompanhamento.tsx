"use client";
// Acompanhamento depois da inscrição: resultado (valores, nota, motivo, datas da fase seguinte),
// caminho das situações e, quando ganho, o contrato em Nossa empresa.
import { FilePlus2, FileSignature, History, PenLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AreaTexto, Botao, BotaoLink, CabecalhoCartao, Campo, Cartao, Entrada } from "@/components/ui/base";
import { Modal } from "@/components/ui/modal";
import { useAviso } from "@/components/ui/toast";
import { brl, data, dataHora, hojeISO, somarDias } from "@/lib/formato";
import { RESULTADO_VAZIO } from "@/lib/regras/acompanhamento-edital";
import { NOME_SITUACAO_EDITAL, type EditalRadar, type ResultadoEdital } from "@/lib/regras/radar-editais";
import { ModalContrato } from "../../empresa/formularios";
import { acaoSalvarResultado, acaoVincularContrato } from "../acoes";
import { ICONE_SITUACAO } from "../comum";

type Props = {
  edital: Pick<EditalRadar, "id" | "titulo" | "orgao" | "link" | "tipo" | "situacao" | "situacaoEm" | "situacaoPor" | "etapas" | "resultado">;
  nomes: Record<string, string>;
};

export function Acompanhamento({ edital: e, nomes }: Props) {
  const r = e.resultado ?? null;
  const [editando, setEditando] = useState(0);
  const [contrato, setContrato] = useState(0);
  const router = useRouter();
  const avisar = useAviso();
  const ganho = e.situacao === "aprovado" || e.situacao === "contratado";
  const licitacao = e.tipo === "licitacao";
  // Editais que mudaram de situação antes do caminho existir têm só a última mudança.
  const etapas = e.etapas?.length ? e.etapas : e.situacaoEm ? [{ situacao: e.situacao, em: e.situacaoEm, por: e.situacaoPor }] : [];

  const campos: [string, string | null][] = r
    ? [
        [licitacao ? "Valor ofertado" : "Valor pedido", r.valorPedido !== null ? brl(r.valorPedido) : null],
        [licitacao ? "Valor adjudicado" : "Valor aprovado", r.valorAprovado !== null ? brl(r.valorAprovado) : null],
        ["Nota ou classificação", r.nota || null],
        ["Resultado previsto", r.dataResultado ? data(r.dataResultado) : null],
        ["Prazo de recurso", r.prazoRecurso ? data(r.prazoRecurso) : null],
        ["Assinatura do contrato", r.dataAssinatura ? data(r.dataAssinatura) : null],
      ]
    : [];
  const preenchidos = campos.filter(([, v]) => v);

  return (
    <Cartao className="animate-surgir">
      <CabecalhoCartao
        titulo="Acompanhamento"
        descricao="Depois da inscrição: resposta do órgão, valores e próximas datas"
        acao={
          <Botao variante="secundario" icone={PenLine} onClick={() => setEditando((n) => n + 1)}>
            {r ? "Editar resultado" : "Registrar resultado"}
          </Botao>
        }
      />
      <div className="space-y-4 p-5 sm:p-6">
        {preenchidos.length === 0 && !r?.motivo && !r?.observacoes ? (
          <p className="text-sm text-tinta-3">
            Registre {licitacao ? "o valor ofertado" : "o valor pedido"}, a data prevista do resultado e o prazo de recurso. As datas podem ir para a Agenda pelo botão “Pôr na Agenda”.
          </p>
        ) : (
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            {preenchidos.map(([rotulo, valor]) => (
              <div key={rotulo} className="rounded-lg bg-superficie-2 px-4 py-3">
                <dt className="text-xs text-tinta-3">{rotulo}</dt>
                <dd className="numeros mt-0.5 font-semibold text-tinta">{valor}</dd>
              </div>
            ))}
            {r?.motivo && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-tinta-3">{e.situacao === "reprovado" ? "Motivo da reprovação" : "Parecer do órgão"}</dt>
                <dd className="mt-0.5 whitespace-pre-line text-tinta">{r.motivo}</dd>
              </div>
            )}
            {r?.observacoes && (
              <div className="sm:col-span-2">
                <dt className="text-xs text-tinta-3">Observações</dt>
                <dd className="mt-0.5 whitespace-pre-line text-tinta-2">{r.observacoes}</dd>
              </div>
            )}
          </dl>
        )}

        {ganho && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-areia px-4 py-3">
            <FileSignature aria-hidden className="size-5 shrink-0 text-ok" />
            {r?.contratoId ? (
              <>
                <p className="min-w-0 flex-1 text-sm text-tinta">Contrato cadastrado em Nossa empresa.</p>
                <BotaoLink href="/contratos" variante="secundario">Ver contratos</BotaoLink>
              </>
            ) : (
              <>
                <p className="min-w-0 flex-1 text-sm text-tinta">
                  {licitacao ? "Licitação ganha: cadastre o contrato para acompanhar a vigência e os pagamentos." : "Aprovado: cadastre o termo de outorga ou contrato para acompanhar a vigência."}
                </p>
                <Botao icone={FilePlus2} onClick={() => setContrato((n) => n + 1)}>Criar contrato</Botao>
              </>
            )}
          </div>
        )}

        {etapas.length > 0 && (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-tinta-3"><History aria-hidden className="size-3.5" />Caminho</p>
            <ol className="space-y-2">
              {[...etapas].reverse().map((x, i) => {
                const Icone = ICONE_SITUACAO[x.situacao];
                return (
                  <li key={`${x.em}-${i}`} className="flex items-start gap-2.5 text-sm">
                    <Icone aria-hidden className="mt-0.5 size-4 shrink-0 text-tinta-3" />
                    <span>
                      <span className="font-medium text-tinta">{NOME_SITUACAO_EDITAL[x.situacao]}</span>
                      <span className="numeros block text-xs text-tinta-3">
                        {dataHora(x.em)}
                        {x.por && nomes[x.por] ? ` · ${nomes[x.por]}` : ""}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>

      {editando > 0 && <ModalResultado key={editando} edital={e} resultado={r} aoFechar={() => setEditando(0)} />}
      {contrato > 0 && (
        <ModalContrato
          key={contrato}
          aberto
          aoFechar={() => setContrato(0)}
          contrato={null}
          leads={[]}
          inicial={{
            cliente: e.orgao,
            produto: e.titulo.length > 110 ? `${e.titulo.slice(0, 109)}…` : e.titulo,
            inicio: r?.dataAssinatura ?? hojeISO(),
            fim: somarDias(r?.dataAssinatura ?? hojeISO(), 365),
            valorMensal: 0,
            valorImplantacao: r?.valorAprovado ?? 0,
            situacao: "aguardando",
            observacoes: `Vindo do edital: ${e.link}`.slice(0, 500),
          }}
          aoCriar={async (contratoId) => {
            const v = await acaoVincularContrato({ id: e.id, contratoId });
            if (!v.ok) avisar({ tom: "risco", texto: v.mensagem });
            router.refresh();
          }}
        />
      )}
    </Cartao>
  );
}

function ModalResultado({ edital: e, resultado, aoFechar }: { edital: Props["edital"]; resultado: ResultadoEdital | null; aoFechar: () => void }) {
  const r = resultado ?? RESULTADO_VAZIO;
  const router = useRouter();
  const avisar = useAviso();
  const [salvando, iniciar] = useTransition();
  const [erros, setErros] = useState<Record<string, string>>({});
  const [mensagem, setMensagem] = useState("");
  const licitacao = e.tipo === "licitacao";
  const err = (c: string) => (erros[c] ? { "aria-invalid": true, "aria-describedby": `res-${c}-erro` } : {});
  const valor = (n: number | null) => (n === null ? "" : String(n));

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo="Resultado do edital"
      descricao="Preencha o que já souber; o resto pode ficar em branco e ser completado depois."
      largura="lg"
      rodape={
        <>
          <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
          <Botao type="submit" form="form-resultado" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Botao>
        </>
      }
    >
      <form
        id="form-resultado"
        noValidate
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          const dados = Object.fromEntries(new FormData(ev.currentTarget).entries());
          iniciar(async () => {
            const res = await acaoSalvarResultado({ ...dados, id: e.id });
            if (!res.ok) {
              setErros(res.erros);
              setMensagem(res.mensagem);
              return;
            }
            avisar({ tom: "ok", texto: "Resultado salvo" });
            aoFechar();
            router.refresh();
          });
        }}
      >
        {mensagem && <p role="alert" className="text-sm text-risco sm:col-span-2">{mensagem}</p>}
        <Campo rotulo={licitacao ? "Valor ofertado (R$)" : "Valor pedido (R$)"} id="res-valorPedido" erro={erros.valorPedido}>
          <Entrada id="res-valorPedido" name="valorPedido" inputMode="decimal" placeholder="Ex.: 80.000,00" defaultValue={valor(r.valorPedido)} {...err("valorPedido")} />
        </Campo>
        <Campo rotulo={licitacao ? "Valor adjudicado (R$)" : "Valor aprovado (R$)"} id="res-valorAprovado" erro={erros.valorAprovado}>
          <Entrada id="res-valorAprovado" name="valorAprovado" inputMode="decimal" defaultValue={valor(r.valorAprovado)} {...err("valorAprovado")} />
        </Campo>
        <Campo rotulo="Nota ou classificação" id="res-nota" erro={erros.nota} ajuda="Ex.: 8,4 ou 3º lugar">
          <Entrada id="res-nota" name="nota" defaultValue={r.nota} {...err("nota")} />
        </Campo>
        <Campo rotulo="Resultado previsto para" id="res-dataResultado" erro={erros.dataResultado}>
          <Entrada id="res-dataResultado" name="dataResultado" type="date" defaultValue={r.dataResultado ?? ""} {...err("dataResultado")} />
        </Campo>
        <Campo rotulo="Prazo de recurso" id="res-prazoRecurso" erro={erros.prazoRecurso}>
          <Entrada id="res-prazoRecurso" name="prazoRecurso" type="date" defaultValue={r.prazoRecurso ?? ""} {...err("prazoRecurso")} />
        </Campo>
        <Campo rotulo="Assinatura do contrato" id="res-dataAssinatura" erro={erros.dataAssinatura}>
          <Entrada id="res-dataAssinatura" name="dataAssinatura" type="date" defaultValue={r.dataAssinatura ?? ""} {...err("dataAssinatura")} />
        </Campo>
        <Campo rotulo="Motivo ou parecer do órgão" id="res-motivo" erro={erros.motivo} ajuda="Se não foi aprovado, o motivo ajuda nas próximas inscrições." className="sm:col-span-2">
          <AreaTexto id="res-motivo" name="motivo" rows={3} defaultValue={r.motivo} {...err("motivo")} />
        </Campo>
        <Campo rotulo="Observações" id="res-observacoes" erro={erros.observacoes} className="sm:col-span-2">
          <AreaTexto id="res-observacoes" name="observacoes" rows={2} defaultValue={r.observacoes} {...err("observacoes")} />
        </Campo>
      </form>
    </Modal>
  );
}
