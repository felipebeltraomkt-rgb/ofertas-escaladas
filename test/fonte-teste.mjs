// ⚠️ FONTE SIMULADA — USADA SOMENTE NOS TESTES AUTOMATIZADOS. Nunca alimenta o painel.
// FONTE_TESTE=vazia simula a Biblioteca de Anúncios fora do ar / bloqueando o acesso.
export { linkBiblioteca } from '../lib/fonte-meta.mjs';
export const pausa = async () => {};
export async function abrirFonte() {
  const vazio = { total: null, cards: [], erro: 'fonte de teste: falha simulada' };
  return { ctx: null, buscar: async () => vazio, anunciante: async () => vazio, pagina: async () => ({}), fechar: async () => {} };
}
