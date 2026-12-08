// Abre e analisa uma página de vendas: texto, HTML, links, menu, checkout, player e duração da VSL, preço.
import { CHECKOUTS, PLATAFORMAS } from './classificar.mjs';
import { extrairPreco } from './precos.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Soma a duração dos segmentos de uma playlist HLS (.m3u8) — dá a duração real do vídeo
async function duracaoHls(ctx, url) {
  try {
    let r = await ctx.request.get(url, { timeout: 15000 }); if (!r.ok()) return null;
    let txt = await r.text();
    if (/#EXT-X-STREAM-INF/.test(txt)) { // playlist mestre → pega a primeira variante
      const v = txt.split('\n').find((l) => l.trim() && !l.startsWith('#'));
      r = await ctx.request.get(new URL(v.trim(), url).href, { timeout: 15000 }); if (!r.ok()) return null;
      txt = await r.text();
    }
    const s = [...txt.matchAll(/#EXTINF:([\d.]+)/g)].reduce((a, m) => a + +m[1], 0);
    return s > 0 ? Math.round(s) : null;
  } catch (e) { return null; }
}

export async function analisarPagina(ctx, page, url, { screenshot } = {}) {
  const hls = new Set();
  const onResp = (resp) => { const u = resp.url(); if (/\.m3u8(\?|$)/.test(u)) hls.add(u); };
  page.on('response', onResp);
  try {
    try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }); } catch (e) { return { erro: 'página não abriu: ' + e.message.split('\n')[0].slice(0, 80) }; }
    await sleep(7000);
    const info = await page.evaluate(() => {
      const videos = []; const walk = (root) => root.querySelectorAll('*').forEach((e) => { if (e.tagName === 'VIDEO') videos.push(e.duration); if (e.shadowRoot) walk(e.shadowRoot); });
      walk(document);
      const scripts = [...document.querySelectorAll('script[src],iframe[src]')].map((e) => e.src);
      return {
        url: location.href, titulo: document.title, texto: document.body ? document.body.innerText.slice(0, 60000) : '',
        html: document.documentElement.outerHTML.slice(0, 500000),
        links: [...document.querySelectorAll('a[href^="http"]')].length,
        hrefs: [...document.querySelectorAll('a[href^="http"]')].map((a) => a.href),
        menu: !!document.querySelector('nav, [role=navigation]'),
        videos: videos.filter((d) => isFinite(d) && d > 20), scripts,
        og: document.querySelector('meta[property="og:image"]')?.content || null,
      };
    }).catch(() => null);
    if (!info) return { erro: 'página não carregou' };
    // Proteção anti-robô (Cloudflare etc.): não dá para validar → pendente, nunca reprovada
    if (info.texto.length < 1500 && /verifica[çc][ãa]o de seguran[çc]a|verificando se voc[êe]|just a moment|um momento…|checking your browser|attention required|verify you are human|cf-chl|captcha/i.test(info.titulo + ' ' + info.texto + ' ' + info.html.slice(0, 20000)))
      return { erro: 'proteção anti-robô do site impediu a leitura' };

    // Checkout: links + URLs no HTML
    const urlsHtml = info.html.match(/https?:\/\/[^"'\s<>\\]+/g) || [];
    const checkouts = [...new Set([...info.hrefs, ...urlsHtml].filter((u) => CHECKOUTS.test(u)).map((u) => u.replace(/&amp;/g, '&')))];
    const checkout = checkouts[0] || (CHECKOUTS.test(info.url) ? info.url : null);
    const plataforma = (PLATAFORMAS.find(([, re]) => re.test(checkouts.join(' ') + ' ' + info.url)) || [])[0] || null;

    // Duração da VSL: <video> carregado, HLS visto na rede, ou playlist do player VTurb/ConverteAI
    let duracao = info.videos.length ? Math.round(Math.max(...info.videos)) : null;
    if (!duracao) for (const u of hls) { duracao = await duracaoHls(ctx, u); if (duracao) break; }
    if (!duracao) {
      for (const s of info.scripts.filter((s) => /converteai\.net\/.+\/players\/.+player\.js|vturb/.test(s)).slice(0, 2)) {
        try {
          const js = await (await ctx.request.get(s, { timeout: 15000 })).text();
          const m3u8 = (js.match(/https?:\/\/[^"']+\.m3u8[^"']*/) || [])[0];
          if (m3u8) { duracao = await duracaoHls(ctx, m3u8); if (duracao) break; }
        } catch (e) {}
      }
    }

    // Preço: primeiro na própria página; se não houver, abre o checkout
    let preco = extrairPreco(info.texto), precoFonte = preco ? 'página de vendas' : null;
    if (!preco && checkout) {
      const p2 = await ctx.newPage();
      try {
        await p2.goto(checkout, { waitUntil: 'domcontentloaded', timeout: 30000 }); await sleep(5000);
        preco = extrairPreco(await p2.evaluate(() => document.body.innerText.slice(0, 20000)));
        if (preco) precoFonte = 'checkout';
      } catch (e) {} finally { await p2.close(); }
    }

    let print = null;
    if (screenshot) { try { await page.screenshot({ path: screenshot, type: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: 1280, height: 900 } }); print = screenshot; } catch (e) {} }
    return { ...info, hrefs: undefined, checkouts, checkout, plataforma, duracao, preco, precoFonte, print };
  } finally { page.off('response', onResp); }
}
