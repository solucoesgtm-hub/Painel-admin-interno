"use client";
// E-mails analisados pela Muse, com filtro por categoria (cliente, lead, edital…).
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Cartao, cn, EstadoVazio } from "@/components/ui/base";
import { LinhaItem } from "@/components/muse/itens";
import { categoriaEmail, contarPorCategoria, nomeCategoriaEmail, type ItemMuse } from "@/lib/regras/muse";

export function ListaEmails({ itens }: { itens: ItemMuse[] }) {
  const [filtro, setFiltro] = useState<string | null>(null);
  const contagem = contarPorCategoria(itens);
  const visiveis = filtro ? itens.filter((i) => categoriaEmail(i) === filtro) : itens;

  if (itens.length === 0) {
    return (
      <Cartao>
        <EstadoVazio icone={MailCheck} titulo="Nada pedindo atenção" texto="A Muse não encontrou e-mails novos que precisem de resposta neste envio." />
      </Cartao>
    );
  }

  const opcoes = [{ categoria: null as string | null, nome: "Todos", total: itens.length }, ...contagem.map((c) => ({ categoria: c.categoria as string | null, nome: nomeCategoriaEmail(c.categoria), total: c.total }))];

  return (
    <Cartao className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-areia px-5 py-4 sm:px-6">
        <h2 className="text-base font-semibold tracking-tight text-tinta">E-mails analisados</h2>
        <div role="radiogroup" aria-label="Filtrar por categoria" className="flex flex-wrap gap-2">
          {opcoes.map((o) => {
            const sel = filtro === o.categoria;
            return (
              <button
                key={o.categoria ?? "todos"}
                type="button"
                role="radio"
                aria-checked={sel}
                onClick={() => setFiltro(o.categoria)}
                className={cn(
                  "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors",
                  sel ? "border-azul bg-azul text-white" : "border-areia-2 bg-superficie text-tinta-2 hover:text-tinta",
                )}
              >
                {o.nome} <span className={cn("numeros ml-1", sel ? "text-white/80" : "text-tinta-3")}>{o.total}</span>
              </button>
            );
          })}
        </div>
      </div>
      <ul className="flex flex-col divide-y divide-areia px-5 sm:px-6">
        {visiveis.map((item, i) => (
          <LinhaItem key={`${item.titulo}-${i}`} item={item} nomeCategoria={nomeCategoriaEmail} />
        ))}
      </ul>
    </Cartao>
  );
}
