// FONTE DE DADOS: Biblioteca de Anúncios da Meta (página pública, todos os países).
// Camada isolada: para trocar de provedor (ex.: um serviço pago), basta criar outro arquivo
// com as mesmas funções (buscar, anunciante, fechar) e apontar para ele em lib/fonte.mjs.
import { chromium } from 'playwright-core';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const pausa = () => sleep(1500 + Math.random() * 2500); // ritmo humano: evita bloqueio

// Roda dentro da página da Biblioteca: lê os cards e os dados internos (página, datas, agrupamento)
const EXTRAIR = () => {
  const spans = [...document.querySelectorAll('span')].filter((s) => /^(Identificação da biblioteca|Library ID|Identificador de la biblioteca):/.test(s.textContent) && !s.children.length);
  const meta = {}, vistos = new Set();
  for (const s of spans) {
    try {
      let c = s; for (let i = 0; i < 8; i++) c = c.parentElement;
      const fk = Object.keys(c).find((x) => x.startsWith('__reactFiber'));
      let f = c[fk]; for (let i = 0; i < 6; i++) f = f.return;
      const lista = f.memoizedProps.adCardsResults;
      if (vistos.has(lista)) continue; vistos.add(lista);
      const walk = (x, d) => {
        if (!x || typeof x !== 'object' || d > 4) return;
        if (x.ad_archive_id) { meta[x.ad_archive_id] = x; return; }
        for (let i = 0; i < (x.length || 0); i++) walk(x[i], d + 1);
      };
      walk(JSON.parse(JSON.stringify(lista, (k, v) => (k === '__fragmentOwner' || k === '__fragments' ? undefined : v))), 0);
    } catch (e) {}
  }
  return spans.map((s) => {
    let c = s; for (let i = 0; i < 8; i++) c = c.parentElement;
    const t = c.innerText;
    const adId = (t.match(/: (\d{8,})/) || [])[1];
    const r = meta[adId] || {};
    const anchors = [...c.querySelectorAll('a')];
    let lp = anchors.map((a) => a.href).find((h) => h.includes('l.facebook.com/l.php'));
    if (lp) { try { lp = new URL(lp).searchParams.get('u'); } catch (e) {} }
    const pageA = anchors.find((a) => /facebook\.com\/(\d+|[^/?]+)\/?$/.test(a.href) && a.innerText.trim());
    const video = c.querySelector('video');
    const imgs = [...c.querySelectorAll('img')].map((i) => i.src).filter((x) => x && !/s60x60|_s\d+x\d+|profile/.test(x) && /fbcdn|cdninstagram/.test(x));
    return {
      pageId: r.page_id || null, adId, mult: r.collation_count || 1, grupo: r.collation_id || adId,
      inicio: r.start_date ? new Date(r.start_date * 1000).toISOString().slice(0, 10) : null,
      pagina: pageA ? pageA.innerText.trim() : '', lp, video: !!video, thumb: (video && video.poster) || imgs[0] || null,
      texto: (t.split(/Patrocinado|Sponsored|Publicidad/)[1] || '').replace(/\d+:\d+ \/ \d+:\d+/g, '').trim().slice(0, 500),
    };
  }).filter((x) => x.pageId);
};

const LIB = (pais) => `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${pais}&media_type=all`;

export async function abrirFonte({ mostrar = false } = {}) {
  const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'msedge', headless: !mostrar });
  const ctx = await browser.newContext({
    locale: 'pt-BR', viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0',
  });
  const paginas = [];
  const pagina = async () => { const p = await ctx.newPage(); paginas.push(p); return p; };

  async function abrir(page, url) {
    for (let i = 0; i < 2; i++) {
      try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); return true; } catch (e) { await sleep(3000); }
    }
    return false;
  }
  async function esperar(page) {
    const t0 = Date.now();
    while (Date.now() - t0 < 15000) {
      const ok = await page.evaluate(() => /resultados?|Nenhum anúncio|results?|No ads match/.test(document.body.innerText)).catch(() => false);
      if (ok) { await sleep(1500); return; }
      await sleep(700);
    }
  }
  async function rolar(page, max) {
    let antes = -1, parado = 0;
    for (let i = 0; i < max && parado < 2; i++) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await sleep(2800);
      const n = await page.evaluate(() => document.body.innerText.length).catch(() => 0);
      parado = n === antes ? parado + 1 : 0; antes = n;
    }
  }
  const total = (page) => page.evaluate(() => {
    const m = document.body.innerText.match(/~?([\d.,]+) (resultados?|results?)/);
    return m ? +m[1].replace(/[.,]/g, '') : (/Nenhum anúncio|No ads match/.test(document.body.innerText) ? 0 : null);
  }).catch(() => null);

  return {
    ctx,
    /** Busca anúncios ativos por palavra-chave num país. exata=true usa frase exata. */
    async buscar({ q, pais = 'BR', exata = false, rolagens = 8, page }) {
      page = page || await pagina();
      const tipo = exata ? 'keyword_exact_phrase' : 'keyword_unordered';
      if (!(await abrir(page, `${LIB(pais)}&q=${encodeURIComponent(exata ? `"${q}"` : q)}&search_type=${tipo}`))) return { erro: 'falha ao abrir', total: null, cards: [] };
      await esperar(page);
      await rolar(page, rolagens);
      return { total: await total(page), cards: await page.evaluate(EXTRAIR).catch(() => []) };
    },
    /** Todos os anúncios ativos de uma página anunciante num país. */
    async anunciante({ pageId, pais = 'BR', rolagens = 2, page }) {
      page = page || await pagina();
      if (!(await abrir(page, `${LIB(pais)}&search_type=page&view_all_page_id=${pageId}`))) return { erro: 'falha ao abrir', total: null, cards: [] };
      await esperar(page);
      if (rolagens) await rolar(page, rolagens);
      return { total: await total(page), cards: await page.evaluate(EXTRAIR).catch(() => []) };
    },
    pagina,
    async fechar() { await browser.close(); },
  };
}

export const linkBiblioteca = {
  anunciante: (pageId, pais = 'BR') => `${LIB(pais)}&search_type=page&view_all_page_id=${pageId}`,
  busca: (q, pais = 'BR') => `${LIB(pais)}&q=${encodeURIComponent(`"${q}"`)}&search_type=keyword_exact_phrase`,
  anuncio: (id) => `https://www.facebook.com/ads/library/?id=${id}`,
};
