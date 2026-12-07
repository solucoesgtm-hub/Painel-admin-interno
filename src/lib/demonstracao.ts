// Dados que ainda não têm fonte real (banco, editais, agentes, catálogo de produtos…).
// Na demonstração (sem DATABASE_URL) vêm dos exemplos fictícios; com o banco ligado, ficam vazios
// até a integração de verdade existir. Nenhuma tela de produção pode mostrar dado fictício.
import "server-only";
import { AGENTES, APROVACOES, FATURAMENTO_MESES, MEI, PRODUTOS } from "./demo/dados";
import { modoDemo } from "./repositorio";

export const aprovacoesPendentes = () => (modoDemo ? APROVACOES : []);
export const agentesAutomacao = () => (modoDemo ? AGENTES : []);
export const catalogoProdutos = () => (modoDemo ? PRODUTOS : []);
/** Série de 12 meses de exemplo; em produção os números saem do extrato do banco. */
export const serieExemplo = () => (modoDemo ? FATURAMENTO_MESES : null);
export const meiExemplo = () => (modoDemo ? MEI : null);
