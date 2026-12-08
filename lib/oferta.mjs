// Agrupamento de anúncios por OFERTA (não por anunciante) e métricas de escala.
import crypto from 'node:crypto';

const RASTREIO = /^(utm_|fbclid|gclid|ttclid|src|sck|xcod|ref|campaign|ad_?id|adset|ad_name|h|fbc|fbp|_hs|mc_|cid|placement|site_source|checkoutmode|off|ck|cupom|coupon)/i;
// Hosts compartilhados por muitos produtos: o caminho identifica a oferta
const HOST_COMPARTILHADO = /^(pay\.hotmart\.com|go\.hotmart\.com|hotmart\.com|pay\.kiwify\.com\.br|kiwify\.app|sun\.eduzz\.com|chk\.eduzz\.com|pay\.cakto\.com\.br|pay\.monetizze\.com\.br|app\.monetizze\.com\.br|pay\.hub\.la|lastlink\.com|ggcheckout\.app|pay\.lastlink\.com|sites\.google\.com|linktr\.ee|bit\.ly|beacons\.ai|hop\.clickbank\.net|checkout\.stripe\.com|buy\.stripe\.com|gumroad\.com|payhip\.com|stan\.store)$/i;

/** Remove parâmetros de rastreio e normaliza a URL de destino. Devolve a chave da oferta. */
export function chaveOferta(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    let caminho = u.pathname.replace(/\/+$/, '').replace(/\/index\.html?$/, '').toLowerCase();
    // Variações de teste A/B comuns ("/vsl2-v4", "-meta-fch") continuam sendo a mesma página
    const manter = [...u.searchParams.keys()].filter((k) => !RASTREIO.test(k));
    const q = HOST_COMPARTILHADO.test(host) ? '' : manter.filter((k) => /^(p|page|produto|product|id|oferta)$/i.test(k)).map((k) => `${k}=${u.searchParams.get(k)}`).join('&');
    return host + (caminho || '') + (q ? '?' + q : '');
  } catch (e) { return null; }
}
export const hostDe = (chave) => (chave || '').split(/[/?]/)[0];
export const hostCompartilhado = (chave) => HOST_COMPARTILHADO.test(hostDe(chave));
export const idOferta = (chave) => crypto.createHash('sha1').update(chave).digest('hex').slice(0, 12);

/** Termo de busca para medir a oferta na Biblioteca (todos os anunciantes). */
export function termoDaOferta(chave) {
  return hostCompartilhado(chave) ? chave.split('?')[0] : hostDe(chave);
}

/**
 * Métricas de escala a partir dos anúncios de UMA oferta.
 * Duplicatas (mesmo criativo com várias veiculações) contam 1 criativo único.
 */
export function metricas(cards, hoje = new Date()) {
  const porGrupo = new Map();
  for (const c of cards) if (!porGrupo.has(c.grupo)) porGrupo.set(c.grupo, c);
  const unicos = [...porGrupo.values()];
  const dias = (d) => (hoje - new Date(d)) / 864e5;
  const datas = unicos.map((c) => c.inicio).filter(Boolean).sort();
  const veiculacoes = unicos.reduce((s, c) => s + (c.mult || 1), 0);
  const textos = new Set(unicos.map((c) => (c.texto || '').slice(0, 120)));
  return {
    anunciosAmostra: veiculacoes,
    criativosUnicos: unicos.length,
    textosDiferentes: textos.size,
    paginas: [...new Set(cards.map((c) => c.pageId))],
    maisAntigo: datas[0] || null,
    diasMaisAntigo: datas[0] ? Math.round(dias(datas[0])) : null,
    novos7d: unicos.filter((c) => c.inicio && dias(c.inicio) <= 7).length,
    novos30d: unicos.filter((c) => c.inicio && dias(c.inicio) <= 30).length,
    ativos7d: unicos.filter((c) => c.inicio && dias(c.inicio) > 7).length,
    ativos14d: unicos.filter((c) => c.inicio && dias(c.inicio) > 14).length,
    ativos30d: unicos.filter((c) => c.inicio && dias(c.inicio) > 30).length,
  };
}

export function nivelEscala(n) {
  if (n == null) return 'Sem dados';
  if (n >= 150) return 'Escala muito elevada';
  if (n >= 80) return 'Escala elevada';
  if (n >= 30) return 'Forte sinal de escala';
  if (n >= 10) return 'Tração inicial';
  return 'Em teste';
}

/** Nível de concorrência por quantidade de ofertas equivalentes VALIDADAS encontradas na busca. */
export function nivelConcorrencia(n, buscasOk) {
  if (!buscasOk) return 'Dados insuficientes';
  if (n === 0) return 'Nenhuma oferta equivalente encontrada na busca';
  if (n <= 2) return 'Baixa concorrência observada';
  if (n <= 6) return 'Concorrência moderada';
  return 'Alta concorrência';
}
