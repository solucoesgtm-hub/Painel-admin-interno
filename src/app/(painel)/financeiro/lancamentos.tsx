"use client";
// Lançamentos à mão no financeiro: um modal só para entrada, saída e baixa de mensalidade.
// Os botões espalhados pela página abrem o mesmo modal pelo contexto.
import { CircleCheck, ExternalLink, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { AreaTexto, Botao, BotaoIcone, Campo, Entrada, Selecao, cn } from "@/components/ui/base";
import { useConfirmar } from "@/components/ui/confirmar";
import { Modal } from "@/components/ui/modal";
import { useAviso } from "@/components/ui/toast";
import { brl, hojeISO } from "@/lib/formato";
import { categoriasDo, nomeMes, type LancamentoManual, type TipoLancamento } from "@/lib/regras/lancamentos";
import { acaoExcluirLancamento, acaoSalvarLancamento } from "./acoes";

export type ContratoOpcao = { id: string; cliente: string; produto: string };
type Inicial = Partial<LancamentoManual>;
type Abrir = (inicial: Inicial) => void;

const Ctx = createContext<Abrir>(() => {});
const useAbrir = () => useContext(Ctx);

const semExemplo = (t: string) => t.replace(/\s*\(exemplo\)$/, "");

export function EditorLancamentos({ contratos, children }: { contratos: ContratoOpcao[]; children: ReactNode }) {
  const [alvo, setAlvo] = useState<{ inicial: Inicial; n: number } | null>(null);
  const abrir: Abrir = (inicial) => setAlvo((a) => ({ inicial, n: (a?.n ?? 0) + 1 }));
  return (
    <Ctx.Provider value={abrir}>
      {children}
      {alvo && <ModalLancamento key={alvo.n} inicial={alvo.inicial} contratos={contratos} aoFechar={() => setAlvo(null)} />}
    </Ctx.Provider>
  );
}

export function BotaoNovoLancamento() {
  const abrir = useAbrir();
  return (
    <Botao icone={Plus} onClick={() => abrir({})}>
      Novo lançamento
    </Botao>
  );
}

/** Baixa de uma mensalidade em aberto: abre o modal já preenchido. */
export function BotaoMarcarPago({ contratoId, cliente, competencia, valor }: { contratoId: string; cliente: string; competencia: string; valor: number }) {
  const abrir = useAbrir();
  return (
    <Botao
      variante="secundario"
      icone={CircleCheck}
      className="min-h-11 px-3 text-[13px]"
      aria-label={`Marcar como paga a mensalidade de ${nomeMes(competencia)} de ${semExemplo(cliente)}`}
      onClick={() =>
        abrir({
          tipo: "entrada",
          categoria: "Mensalidade",
          contratoId,
          cliente,
          mensalidade: competencia,
          valor,
          data: hojeISO(),
          descricao: `Mensalidade ${nomeMes(competencia)} — ${semExemplo(cliente)}`,
        })
      }
    >
      Marcar como pago
    </Botao>
  );
}

/** Editar um lançamento manual (ou a baixa de uma mensalidade). */
export function BotaoEditarLancamento({ lancamento, rotulo }: { lancamento: LancamentoManual; rotulo?: string }) {
  const abrir = useAbrir();
  return rotulo ? (
    <Botao variante="fantasma" icone={Undo2} className="min-h-11 px-3 text-[13px]" onClick={() => abrir(lancamento)}>
      {rotulo}
    </Botao>
  ) : (
    <BotaoIcone icone={Pencil} rotulo={`Editar lançamento: ${lancamento.descricao}`} onClick={() => abrir(lancamento)} />
  );
}

export function LinkComprovante({ href }: { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-azul-escuro hover:underline pointer-coarse:min-h-11"
      aria-label="Abrir comprovante (abre em nova aba)"
    >
      <ExternalLink aria-hidden className="size-3" />
      Comprovante
    </a>
  );
}

function ModalLancamento({ inicial, contratos, aoFechar }: { inicial: Inicial; contratos: ContratoOpcao[]; aoFechar: () => void }) {
  const router = useRouter();
  const avisar = useAviso();
  const confirmar = useConfirmar();
  const [salvando, iniciar] = useTransition();
  const [erros, setErros] = useState<Record<string, string>>({});
  const [mensagem, setMensagem] = useState("");
  const [tipo, setTipo] = useState<TipoLancamento>(inicial.tipo ?? "entrada");
  const existente = inicial.id ? (inicial as LancamentoManual) : null;
  const mensalidade = inicial.mensalidade ?? null;
  // "Mensalidade" só pelo botão Marcar como pago, que liga o valor ao contrato e ao mês.
  const categorias = categoriasDo(tipo).filter((c) => c !== "Mensalidade");
  const err = (c: string) => (erros[c] ? { "aria-invalid": true, "aria-describedby": `lan-${c}-erro` } : {});
  const valorInicial = inicial.valor !== undefined ? inicial.valor.toFixed(2).replace(".", ",") : "";

  const salvar = (form: HTMLFormElement) =>
    iniciar(async () => {
      const dados = Object.fromEntries(new FormData(form).entries());
      const r = await acaoSalvarLancamento({ ...dados, id: existente?.id });
      if (!r.ok) {
        setErros(r.erros);
        setMensagem(r.mensagem);
        return;
      }
      avisar({ tom: "ok", texto: mensalidade ? (existente ? "Pagamento atualizado" : "Mensalidade marcada como paga") : existente ? "Lançamento atualizado" : "Lançamento salvo" });
      aoFechar();
      router.refresh();
    });

  const excluir = async () => {
    if (!existente) return;
    const ok = await confirmar({
      titulo: mensalidade ? "Desfazer o pagamento?" : "Excluir lançamento?",
      descricao: mensalidade ? (
        <>A mensalidade de <strong className="font-medium text-tinta">{nomeMes(mensalidade)}</strong> volta a ficar em aberto e o valor sai das entradas.</>
      ) : (
        <>
          <strong className="font-medium text-tinta">{existente.descricao}</strong> ({brl(existente.valor)}) sai das contas do financeiro para todos os sócios.
        </>
      ),
      rotulo: mensalidade ? "Desfazer pagamento" : "Excluir lançamento",
      pendente: "Salvando…",
      acao: async () => {
        const r = await acaoExcluirLancamento({ id: existente.id });
        if (!r.ok) throw new Error(r.mensagem);
      },
    });
    if (!ok) return;
    avisar({ tom: "ok", texto: mensalidade ? "Pagamento desfeito" : "Lançamento excluído" });
    aoFechar();
    router.refresh();
  };

  return (
    <Modal
      aberto
      aoFechar={aoFechar}
      titulo={mensalidade ? (existente ? "Pagamento da mensalidade" : "Marcar mensalidade como paga") : existente ? "Editar lançamento" : "Novo lançamento"}
      descricao={
        mensalidade
          ? `${semExemplo(inicial.cliente ?? "")} · ${nomeMes(mensalidade)}`
          : "Entradas e saídas fora do banco, ou antes de o Inter ser ligado. Se o mesmo valor aparecer depois no extrato, ele não é contado duas vezes."
      }
      largura="lg"
      rodape={
        <>
          {existente && (
            <Botao type="button" variante="fantasma" icone={Trash2} onClick={excluir} className="mr-auto text-risco">
              {mensalidade ? "Desfazer pagamento" : "Excluir"}
            </Botao>
          )}
          <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
          <Botao type="submit" form="form-lancamento" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Botao>
        </>
      }
    >
      <form
        id="form-lancamento"
        noValidate
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          salvar(ev.currentTarget);
        }}
      >
        {mensagem && <p role="alert" className="text-sm text-risco sm:col-span-2">{mensagem}</p>}

        {mensalidade ? (
          <>
            <input type="hidden" name="tipo" value="entrada" />
            <input type="hidden" name="categoria" value="Mensalidade" />
            <input type="hidden" name="contratoId" value={inicial.contratoId ?? ""} />
            <input type="hidden" name="cliente" value={inicial.cliente ?? ""} />
            <input type="hidden" name="mensalidade" value={mensalidade} />
            <input type="hidden" name="descricao" value={inicial.descricao ?? ""} />
          </>
        ) : (
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium text-tinta">Tipo</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["entrada", "saida"] as const).map((t) => (
                <label
                  key={t}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center justify-center rounded-lg border text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-azul",
                    tipo === t ? (t === "entrada" ? "border-ok bg-ok-suave text-ok" : "border-risco bg-risco-suave text-risco") : "border-areia-2 text-tinta-2",
                  )}
                >
                  <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} className="sr-only" />
                  {t === "entrada" ? "Entrada" : "Saída"}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <Campo rotulo="Valor (R$)" id="lan-valor" erro={erros.valor}>
          <Entrada id="lan-valor" name="valor" inputMode="decimal" placeholder="Ex.: 290,00" defaultValue={valorInicial} required {...err("valor")} />
        </Campo>
        <Campo rotulo={mensalidade ? "Pago em" : "Data"} id="lan-data" erro={erros.data}>
          <Entrada id="lan-data" name="data" type="date" defaultValue={inicial.data ?? hojeISO()} required {...err("data")} />
        </Campo>

        {!mensalidade && (
          <>
            <Campo rotulo="Descrição" id="lan-descricao" erro={erros.descricao} className="sm:col-span-2">
              <Entrada id="lan-descricao" name="descricao" defaultValue={inicial.descricao ?? ""} placeholder={tipo === "entrada" ? "Ex.: Implantação — Clínica" : "Ex.: Renovação do domínio"} required {...err("descricao")} />
            </Campo>
            <Campo rotulo="Categoria" id="lan-categoria" erro={erros.categoria}>
              <Selecao key={tipo} id="lan-categoria" name="categoria" defaultValue={inicial.tipo === tipo && inicial.categoria ? inicial.categoria : categorias[0]} {...err("categoria")}>
                {categorias.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo="Cliente ou contrato" id="lan-contratoId" erro={erros.contratoId} ajuda="Opcional">
              <Selecao id="lan-contratoId" name="contratoId" defaultValue={inicial.contratoId ?? ""} {...err("contratoId")}>
                <option value="">Nenhum</option>
                {contratos.map((c) => (
                  <option key={c.id} value={c.id}>{semExemplo(c.cliente)} — {c.produto}</option>
                ))}
              </Selecao>
            </Campo>
          </>
        )}

        <Campo rotulo="Link do comprovante" id="lan-comprovante" erro={erros.comprovante} ajuda="Opcional. Guarde no Drive da GTM e cole o link." className="sm:col-span-2">
          <Entrada id="lan-comprovante" name="comprovante" type="url" inputMode="url" placeholder="https://" defaultValue={inicial.comprovante ?? ""} {...err("comprovante")} />
        </Campo>
        <Campo rotulo="Observações" id="lan-observacoes" erro={erros.observacoes} className="sm:col-span-2">
          <AreaTexto id="lan-observacoes" name="observacoes" rows={2} defaultValue={inicial.observacoes ?? ""} {...err("observacoes")} />
        </Campo>
      </form>
    </Modal>
  );
}
