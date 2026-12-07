import type { Metadata } from "next";
import { CalendarClock, CheckCircle2, ExternalLink, Lightbulb, Send, XCircle } from "lucide-react";
import { CabecalhoCartao, CabecalhoPagina, Cartao, EstadoVazio, Etiqueta, Metrica } from "@/components/ui/base";
import { dataCurta, dataHora } from "@/lib/formato";
import { NOME_REDE, NOME_SITUACAO_POST, NOME_TIPO_MIDIA, NOME_TURNO, resumoPosts, sugestoesAbertas, type Post, type RedePost } from "@/lib/regras/muse";
import { listarPostsMuse, listarRelatoriosMuseDoTipo, listarSugestoesDecididas } from "@/lib/repositorio";
import { exigirSocio } from "@/lib/sessao";
import { BotaoTirarDaFila, QuadroSugestoes } from "./quadro";

export const metadata: Metadata = { title: "Posts" };

const DIAS_SUGESTOES = 7;
const DIAS_HISTORICO = 30;

const nomeRede = (r: string) => NOME_REDE[r as RedePost] ?? r;
const nomeMidia = (t: string | null) => (t ? (NOME_TIPO_MIDIA as Record<string, string>)[t] ?? t : null);
/** Nome curto do post, usado no histórico ao tirar da fila. */
const nomePost = (p: Post) => `${nomeRede(p.rede)} · ${p.destino} — ${p.texto.replace(/\s+/g, " ").slice(0, 60)}`;

export default async function PaginaPosts() {
  await exigirSocio();
  const [posts, relatorios, decididas] = await Promise.all([
    listarPostsMuse(DIAS_HISTORICO),
    listarRelatoriosMuseDoTipo("sugestoes", DIAS_SUGESTOES),
    listarSugestoesDecididas(DIAS_HISTORICO),
  ]);
  const sugestoes = sugestoesAbertas(relatorios, decididas);
  const fila = posts.filter((p) => p.status === "pending").sort((a, b) => (a.data ?? "").localeCompare(b.data ?? "") || (a.turno ?? "").localeCompare(b.turno ?? ""));
  const feitos = posts.filter((p) => p.status !== "pending");
  const resumo = resumoPosts(posts);
  // Destino padrão no formulário: o último usado em cada rede.
  const destinos: Partial<Record<RedePost, string>> = {};
  for (const p of [...posts].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))) destinos[p.rede as RedePost] ??= p.destino;

  return (
    <>
      <CabecalhoPagina
        titulo="Posts"
        descricao="A Muse sugere, um sócio revisa e aprova, e a Muse publica no Instagram e no Facebook da GTM. Nada é publicado sem aprovação."
      />

      <div className="mb-5 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Metrica rotulo="Sugestões para revisar" valor={sugestoes.length} icone={Lightbulb} tom={sugestoes.length > 0 ? "azul" : "neutro"} />
        <Metrica rotulo="Na fila" valor={resumo.naFila} icone={CalendarClock} />
        <Metrica rotulo={`Publicados em ${DIAS_HISTORICO} dias`} valor={resumo.publicados} icone={CheckCircle2} tom="ok" />
        <Metrica rotulo={`Falhas em ${DIAS_HISTORICO} dias`} valor={resumo.falhas} icone={XCircle} tom={resumo.falhas > 0 ? "risco" : "neutro"} />
      </div>

      <div className="flex flex-col gap-4">
        <QuadroSugestoes sugestoes={sugestoes} destinos={destinos} />

        <Cartao className="overflow-hidden">
          <CabecalhoCartao titulo="Na fila" descricao="Aprovados, esperando a Muse publicar. Dá para tirar da fila até ela publicar." />
          {fila.length === 0 ? (
            <EstadoVazio icone={CalendarClock} titulo="Fila vazia" texto="Os posts aprovados aparecem aqui até a Muse publicar." />
          ) : (
            <ul className="flex flex-col divide-y divide-areia px-5 sm:px-6">
              {fila.map((p) => (
                <LinhaPost key={p.id} p={p} acao={<BotaoTirarDaFila id={p.id} nome={nomePost(p)} />} />
              ))}
            </ul>
          )}
        </Cartao>

        <Cartao className="overflow-hidden">
          <CabecalhoCartao titulo="Publicados e falhas" descricao={`O que a Muse fez nos últimos ${DIAS_HISTORICO} dias.`} />
          {feitos.length === 0 ? (
            <EstadoVazio icone={Send} titulo="Nada publicado ainda" texto="Quando a Muse publicar ou falhar, o resultado aparece aqui com o link ou o motivo." />
          ) : (
            <ul className="flex flex-col divide-y divide-areia px-5 sm:px-6">
              {feitos.map((p) => (
                <LinhaPost key={p.id} p={p} />
              ))}
            </ul>
          )}
        </Cartao>
      </div>
    </>
  );
}

function LinhaPost({ p, acao }: { p: Post; acao?: React.ReactNode }) {
  const tom = p.status === "published" ? "ok" : p.status === "failed" ? "risco" : "alerta";
  const midia = nomeMidia(p.tipoMidia);
  return (
    <li className="flex flex-col gap-2 py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-medium text-tinta">
          {nomeRede(p.rede)} · {p.destino}
        </p>
        <Etiqueta tom={tom}>{NOME_SITUACAO_POST[p.status]}</Etiqueta>
      </div>
      <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-tinta-2">{p.texto}</p>
      <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-tinta-3">
        {p.data && (
          <span>
            {p.status === "pending" ? "Publicar em" : "Previsto para"} {dataCurta(p.data)}
            {p.turno ? `, ${NOME_TURNO[p.turno].toLowerCase()}` : ""}
          </span>
        )}
        {p.publicadoEm && <span>Publicado em {dataHora(p.publicadoEm)}</span>}
        {midia && <span>{midia}</span>}
        {p.midiaUrl && (
          <a href={p.midiaUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center underline underline-offset-2 hover:text-tinta pointer-coarse:min-h-11">
            Ver mídia<span className="sr-only"> (abre em nova aba)</span>
          </a>
        )}
      </p>
      {p.status === "failed" && p.erro && <p className="text-sm text-risco">Motivo: {p.erro}</p>}
      {(p.postUrl || acao) && (
        <div className="flex flex-wrap gap-2 pt-1">
          {p.postUrl && (
            <a
              href={p.postUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-areia-2 bg-superficie px-5 text-sm font-semibold text-tinta hover:bg-papel-forte"
            >
              <ExternalLink aria-hidden className="size-4" /> Ver post<span className="sr-only"> (abre em nova aba)</span>
            </a>
          )}
          {acao}
        </div>
      )}
    </li>
  );
}
