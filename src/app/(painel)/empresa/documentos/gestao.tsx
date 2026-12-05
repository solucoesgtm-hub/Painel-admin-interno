"use client";
// Certidões e documentos da GTM: lista por tipo, cadastro e edição num modal, exclusão com confirmação.
import { ExternalLink, FilePlus2, Landmark, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { AreaTexto, Botao, BotaoIcone, CabecalhoCartao, Campo, Cartao, Entrada, Selecao } from "@/components/ui/base";
import { useConfirmar } from "@/components/ui/confirmar";
import { Modal } from "@/components/ui/modal";
import { useAviso } from "@/components/ui/toast";
import { data } from "@/lib/formato";
import { INFO_DOCUMENTO, situacaoDocumento, TIPOS_DOCUMENTO, type DocumentoEmpresa, type TipoDocumento } from "@/lib/regras/documentos";
import { acaoExcluirDocumento, acaoSalvarDocumento } from "./acoes";
import { EtiquetaDocumento } from "./comum";

const CERTIDOES = TIPOS_DOCUMENTO.filter((t) => INFO_DOCUMENTO[t].certidao);
const DA_EMPRESA: TipoDocumento[] = ["ccmei", "cartao_cnpj"];
const OUTROS: TipoDocumento[] = ["atestado", "curriculo", "outro"];

type Alvo = { documento: DocumentoEmpresa | null; tipo: TipoDocumento; n: number };

export function GestaoDocumentos({ documentos, hoje }: { documentos: DocumentoEmpresa[]; hoje: string }) {
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const abrir = (documento: DocumentoEmpresa | null, tipo: TipoDocumento) => setAlvo((a) => ({ documento, tipo, n: (a?.n ?? 0) + 1 }));
  const doTipo = (t: TipoDocumento) => documentos.filter((d) => d.tipo === t).sort((a, b) => (b.validade ?? "").localeCompare(a.validade ?? ""));
  const outros = documentos.filter((d) => OUTROS.includes(d.tipo));

  return (
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      <Cartao className="animate-surgir escala-1 xl:row-span-2">
        <CabecalhoCartao titulo="Certidões" descricao="Pedidas na habilitação de licitações e em muitos editais de fomento" />
        <ul className="divide-y divide-areia">
          {CERTIDOES.map((t) => {
            const lista = doTipo(t);
            return lista.length === 0 ? (
              <LinhaVazia key={t} tipo={t} aoCadastrar={() => abrir(null, t)} />
            ) : (
              lista.map((d) => <LinhaDocumento key={d.id} d={d} hoje={hoje} aoEditar={() => abrir(d, d.tipo)} />)
            );
          })}
        </ul>
      </Cartao>

      <Cartao className="animate-surgir escala-2">
        <CabecalhoCartao titulo="Documentos da empresa" descricao="Cadastro do MEI e do CNPJ" />
        <ul className="divide-y divide-areia">
          {DA_EMPRESA.map((t) => {
            const lista = doTipo(t);
            return lista.length === 0 ? (
              <LinhaVazia key={t} tipo={t} aoCadastrar={() => abrir(null, t)} />
            ) : (
              lista.map((d) => <LinhaDocumento key={d.id} d={d} hoje={hoje} aoEditar={() => abrir(d, d.tipo)} />)
            );
          })}
        </ul>
      </Cartao>

      <Cartao className="animate-surgir escala-3">
        <CabecalhoCartao
          titulo="Atestados e currículos"
          descricao="Atestados de clientes atendidos contam muito em licitações"
          acao={<Botao variante="secundario" icone={FilePlus2} onClick={() => abrir(null, "atestado")}>Adicionar</Botao>}
        />
        {outros.length === 0 ? (
          <p className="px-5 py-4 text-sm text-tinta-3 sm:px-6">
            Nenhum ainda. Peça a cada cliente atendido um atestado de capacidade técnica (papel timbrado, o que foi entregue, período e assinatura).
          </p>
        ) : (
          <ul className="divide-y divide-areia">
            {outros.map((d) => <LinhaDocumento key={d.id} d={d} hoje={hoje} aoEditar={() => abrir(d, d.tipo)} />)}
          </ul>
        )}
      </Cartao>

      <ModalDocumento key={alvo?.n ?? -1} alvo={alvo} aoFechar={() => setAlvo(null)} />
    </div>
  );
}

function LinhaDocumento({ d, hoje, aoEditar }: { d: DocumentoEmpresa; hoje: string; aoEditar: () => void }) {
  const info = INFO_DOCUMENTO[d.tipo];
  const s = situacaoDocumento(d, hoje);
  const precisaRenovar = info.certidao && s.tipo !== "valido";
  return (
    <li className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:px-6">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-tinta">{d.nome}</span>
          {(info.certidao || d.validade) && <EtiquetaDocumento situacao={s} />}
        </p>
        <p className="numeros mt-0.5 text-[13px] text-tinta-3">
          {[d.validade && `Válida até ${data(d.validade)}`, d.emitidoEm && `emitida em ${data(d.emitidoEm)}`, !info.certidao && d.tipo !== "outro" && info.nome !== d.nome && info.nome]
            .filter(Boolean)
            .join(" · ") || "Sem validade"}
        </p>
        {d.observacoes && <p className="mt-0.5 text-[13px] text-tinta-2">{d.observacoes}</p>}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1">
        {d.link && <LinkExterno href={d.link} rotulo={`Abrir ${d.nome}`}>Abrir</LinkExterno>}
        {precisaRenovar && info.emitir && <LinkExterno href={info.emitir} rotulo={`Emitir nova ${d.nome}`} destaque>Emitir nova</LinkExterno>}
        <BotaoIcone icone={Pencil} rotulo={`Editar ${d.nome}`} onClick={aoEditar} />
      </div>
    </li>
  );
}

function LinhaVazia({ tipo, aoCadastrar }: { tipo: TipoDocumento; aoCadastrar: () => void }) {
  const info = INFO_DOCUMENTO[tipo];
  return (
    <li className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:px-6">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-tinta-2">{info.nome}</p>
        <p className="text-[13px] text-tinta-3">Não cadastrada{info.certidao && /\d/.test(info.validadeTipica ?? "") ? ` · costuma valer ${info.validadeTipica}` : ""}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1">
        {info.emitir && <LinkExterno href={info.emitir} rotulo={`Emitir ${info.nome}`}>Emitir</LinkExterno>}
        <Botao variante="fantasma" icone={FilePlus2} onClick={aoCadastrar} aria-label={`Cadastrar ${info.nome}`}>Cadastrar</Botao>
      </div>
    </li>
  );
}

function LinkExterno({ href, rotulo, destaque, children }: { href: string; rotulo: string; destaque?: boolean; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${rotulo} (abre em nova aba)`}
      className={
        destaque
          ? "inline-flex min-h-11 items-center gap-1.5 rounded-full bg-azul px-4 text-sm font-semibold text-white hover:bg-azul-escuro"
          : "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-azul-escuro hover:underline"
      }
    >
      <ExternalLink aria-hidden className="size-4" /> {children}
    </a>
  );
}

function ModalDocumento({ alvo, aoFechar }: { alvo: Alvo | null; aoFechar: () => void }) {
  const router = useRouter();
  const avisar = useAviso();
  const confirmar = useConfirmar();
  const [salvando, iniciar] = useTransition();
  const [erros, setErros] = useState<Record<string, string>>({});
  const [mensagem, setMensagem] = useState("");
  const d = alvo?.documento ?? null;
  const [tipo, setTipo] = useState<TipoDocumento>(alvo?.tipo ?? "cnd_federal");
  const [nome, setNome] = useState(d?.nome ?? INFO_DOCUMENTO[alvo?.tipo ?? "cnd_federal"].nome);
  const info = INFO_DOCUMENTO[tipo];
  const err = (c: string) => (erros[c] ? { "aria-invalid": true, "aria-describedby": `doc-${c}-erro` } : {});

  const salvar = (form: HTMLFormElement) =>
    iniciar(async () => {
      const dados = Object.fromEntries(new FormData(form).entries());
      const r = await acaoSalvarDocumento({ ...dados, id: d?.id });
      if (!r.ok) {
        setErros(r.erros);
        setMensagem(r.mensagem);
        return;
      }
      avisar({ tom: "ok", texto: d ? `Documento atualizado: ${nome}` : `Documento cadastrado: ${nome}` });
      aoFechar();
      router.refresh();
    });

  const excluir = async () => {
    if (!d) return;
    const ok = await confirmar({
      titulo: "Excluir documento?",
      descricao: (
        <>
          <strong className="font-medium text-tinta">{d.nome}</strong> sai da lista do Hub para todos os sócios. O arquivo no link não é apagado.
        </>
      ),
      rotulo: "Excluir documento",
      pendente: "Excluindo…",
      acao: async () => {
        const r = await acaoExcluirDocumento({ id: d.id });
        if (!r.ok) throw new Error(r.mensagem);
      },
    });
    if (!ok) return;
    avisar({ tom: "ok", texto: `Documento excluído: ${d.nome}` });
    aoFechar();
    router.refresh();
  };

  return (
    <Modal
      aberto={!!alvo}
      aoFechar={aoFechar}
      titulo={d ? "Editar documento" : "Novo documento"}
      descricao="Guarde o arquivo no Google Drive da GTM e cole o link aqui. O Hub avisa antes de a certidão vencer."
      largura="lg"
      rodape={
        <>
          {d && <Botao type="button" variante="fantasma" icone={Trash2} onClick={excluir} className="mr-auto text-risco">Excluir</Botao>}
          <Botao type="button" variante="secundario" onClick={aoFechar}>Cancelar</Botao>
          <Botao type="submit" form="form-documento" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Botao>
        </>
      }
    >
      <form
        id="form-documento"
        noValidate
        className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        onSubmit={(ev) => {
          ev.preventDefault();
          salvar(ev.currentTarget);
        }}
      >
        {mensagem && <p role="alert" className="text-sm text-risco sm:col-span-2">{mensagem}</p>}
        <Campo rotulo="Tipo" id="doc-tipo" erro={erros.tipo}>
          <Selecao
            id="doc-tipo"
            name="tipo"
            value={tipo}
            onChange={(e) => {
              const novo = e.target.value as TipoDocumento;
              // Troca o nome junto, se ainda era o nome padrão do tipo anterior.
              if (!nome.trim() || nome === INFO_DOCUMENTO[tipo].nome) setNome(INFO_DOCUMENTO[novo].nome);
              setTipo(novo);
            }}
            {...err("tipo")}
          >
            {TIPOS_DOCUMENTO.map((t) => <option key={t} value={t}>{INFO_DOCUMENTO[t].nome}</option>)}
          </Selecao>
        </Campo>
        <Campo rotulo="Nome" id="doc-nome" erro={erros.nome} ajuda={tipo === "atestado" ? "Ex.: Atestado — Clínica Exemplo" : undefined}>
          <Entrada id="doc-nome" name="nome" value={nome} onChange={(e) => setNome(e.target.value)} {...err("nome")} />
        </Campo>
        <Campo rotulo="Emitida em" id="doc-emitidoEm" erro={erros.emitidoEm}>
          <Entrada id="doc-emitidoEm" name="emitidoEm" type="date" defaultValue={d?.emitidoEm ?? ""} {...err("emitidoEm")} />
        </Campo>
        <Campo
          rotulo={info.certidao ? "Válida até" : "Válida até (opcional)"}
          id="doc-validade"
          erro={erros.validade}
          ajuda={info.validadeTipica ? `Costuma valer ${info.validadeTipica}. Use a data escrita na certidão.` : undefined}
        >
          <Entrada id="doc-validade" name="validade" type="date" defaultValue={d?.validade ?? ""} {...err("validade")} />
        </Campo>
        <Campo rotulo="Link do arquivo (opcional)" id="doc-link" erro={erros.link} ajuda="Link do Google Drive ou do site do órgão, começando com https://." className="sm:col-span-2">
          <Entrada id="doc-link" name="link" type="url" inputMode="url" placeholder="https://drive.google.com/…" defaultValue={d?.link ?? ""} {...err("link")} />
        </Campo>
        <Campo rotulo="Observações (opcional)" id="doc-observacoes" erro={erros.observacoes} className="sm:col-span-2">
          <AreaTexto id="doc-observacoes" name="observacoes" rows={2} defaultValue={d?.observacoes ?? ""} {...err("observacoes")} />
        </Campo>
        {info.emitir && (
          <p className="flex items-center gap-2 text-[13px] text-tinta-3 sm:col-span-2">
            <Landmark aria-hidden className="size-4 shrink-0" />
            <span>
              Emitir no site oficial:{" "}
              <a href={info.emitir} target="_blank" rel="noopener noreferrer" className="font-medium text-azul-escuro underline-offset-2 hover:underline">
                {new URL(info.emitir).hostname}<span className="sr-only"> (abre em nova aba)</span>
              </a>
            </span>
          </p>
        )}
      </form>
    </Modal>
  );
}

