// Dados que ainda não têm fonte real (banco, editais, agentes, catálogo de produtos…).
// Na demonstração (sem DATABASE_URL) vêm dos exemplos fictícios; com o banco ligado, ficam vazios
// até a integração de verdade existir. Nenhuma tela de produção pode mostrar dado fictício.
import "server-only";
import { AGENTES, APROVACOES, EDITAIS, FATURAMENTO_MESES, MEI, MENSALIDADES, PERFIL_GTM, PRODUTOS } from "./demo/dados";
import { modoDemo } from "./repositorio";

export const aprovacoesPendentes = () => (modoDemo ? APROVACOES : []);
export const agentesAutomacao = () => (modoDemo ? AGENTES : []);
export const editaisCadastrados = () => (modoDemo ? EDITAIS : []);
export const catalogoProdutos = () => (modoDemo ? PRODUTOS : []);
/** Certidões da GTM com validade. Ainda sem cadastro real: vazio em produção. */
export const certidoesGtm = () => (modoDemo ? PERFIL_GTM.certidoes : []);
/** Mensalidades de exemplo, só para a demonstração sem contratos. */
export const mensalidadesExemplo = () => (modoDemo ? MENSALIDADES : []);
/** Série de 12 meses de exemplo; em produção os números saem do extrato do banco. */
export const serieExemplo = () => (modoDemo ? FATURAMENTO_MESES : null);
export const meiExemplo = () => (modoDemo ? MEI : null);
