// Minerador de ofertas low ticket escaladas — Biblioteca de Anúncios da Meta (Brasil)
// Uso: node minerar.mjs            (rápido: ~70 anunciantes)
//      node minerar.mjs completo   (mais buscas e anunciantes)
//      node minerar.mjs mostrar    (abre o navegador visível, útil se a Meta pedir verificação)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(DIR, 'data');
const SITE = path.join(DIR, 'site');
const THUMBS = path.join(SITE, 'thumbs');
fs.mkdirSync(DATA, { recursive: true });
fs.mkdirSync(THUMBS, { recursive: true });

const ARGS = process.argv.slice(2);
const COMPLETO = ARGS.includes('completo');
const MOSTRAR = ARGS.includes('mostrar');
const MAX_CANDIDATOS = COMPLETO ? 400 : 220;
const ROLAGENS = COMPLETO ? 10 : 7;
const PARALELO = 2;
const pausa = () => sleep(1500 + Math.random() * 2500); // ritmo humano, evita bloqueio da Meta

// Termos que aparecem em anúncios de infoprodutos low ticket no Brasil
const BUSCAS = [
  'acesso imediato', 'garantia de 7 dias', 'acesso vitalício', 'e-book', 'ebook pdf', 'bônus exclusivos',
  'pay.kiwify.com.br', 'pay.hotmart.com', 'ggcheckout', 'pay.cakto.com.br', 'por apenas R$', 'R$ 19,90',
  'R$ 27', 'R$ 37', 'guia prático', 'receba no seu e-mail', 'método', 'protocolo',
  ...(COMPLETO ? ['R$ 9,90', 'R$ 47', 'R$ 17', 'R$ 29,90', 'apostila', 'kit completo', 'desafio 21 dias', 'plano alimentar',
    'curso online', 'lastlink', 'perfectpay', 'eduzz', 'área de membros', 'aprenda do zero', 'passo a passo'] : []),
];

// Nicho: cada termo precisa começar no início de uma palavra (evita "dor" dentro de "vendedor")
const N = (nome, termos) => [nome, new RegExp('(?<![\\p{L}])(?:' + termos + ')', 'iu')];
const NICHOS = [
  N('Emagrecimento', 'emagrec|perder peso|perca peso|quilos|barriga|gordura|dieta|secar|jejum|low carb|metabolismo|lipedema|chá seca'),
  N('Saúde', 'dores?(?![\\p{L}])|artrose|coluna|diabet|pressão alta|ansiedade|insônia|joelho|ciático|fibromialg|varizes|tireoide|intestino|menopausa|próstata|labirintite|zumbido|enxaqueca|hérnia|colesterol'),
  N('Renda extra', 'renda extra|ganhar dinheiro|faturar|lucrar|empreend|negócio próprio|delivery|revenda|afiliad|dropshipping|tráfego pago|vender (mais|pela|no)|primeira venda'),
  N('Relacionamento', 'relacionament|conquistar|reconquist|casamento|namor|sedução|atração|ciúme|traição|ex volt'),
  N('Espiritualidade', 'oração|orações|jesus|bíblia|salmo|espiritual|orixá|tarot|signo|novena|prosperidade|lei da atração|louvor|cristã|gospel|evangél'),
  N('Beleza', 'unhas?(?![\\p{L}])|cabelo|maquiag|cílios|sobrancelha|estética|skincare|manchas|rugas|calvície|penteado|nail|alongamento de unha|design de sobrancelha'),
  N('Culinária', 'receitas?(?![\\p{L}])|bolos?(?![\\p{L}])|doces?(?![\\p{L}])|confeit|cozinha|marmita|salgad|pães|brigadeiro|airfryer|ovos de páscoa|panetone'),
  N('Educação/Concursos', 'concurso|enem|inglês|espanhol|idioma|redação|matemática|alfabetiz|vestibular|oab|lei seca|fluente|fluência|português'),
  N('Filhos/Maternidade', 'bebê|filhos?(?![\\p{L}])|criança|gestante|grávida|maternidade|amamenta|autis|tdah|desfralde|infantil|educação parental'),
  N('Pets', 'cachorro|cães|gatos?(?![\\p{L}])|pets?(?![\\p{L}])|filhote|adestr'),
  N('Artesanato', 'crochê|croche|costura|artesanato|bordado|tricô|amigurumi|biscuit|velas artesan|sabonete|resina|laços|moldes'),
  N('Fitness', 'treino|academia|glúteo|hipertrofia|exercício|pilates|abdômen|calistenia|musculação'),
  N('Tecnologia/IA', 'chatgpt|inteligência artificial|ia(?![\\p{L}])|excel|planilha|canva|programação|figurinhas|edição de vídeo|capcut'),
  N('Profissões', 'enfermag|fisioterap|nutricion|psicólog|advogad|contábil|eletricista|mecânic|barbeir|cuidador|massag|ultrassom|segurança do trabalho|técnico em'),
  N('Música', 'violão|teclado|guitarra|cantar|música|louvores|partitura|bateria'),
];

// Marcas grandes, varejo, telecom e bancos (não são infoprodutos low ticket)
const MARCAS = /amazon.|mercadolivre|magazineluiza|magalu|shopee|aliexpress|shein|temu.|americanas|casasbahia|pontofrio|carrefour|paodeacucar|pão de açúcar|assai|atacad|bemol|lojastorra|renner|riachuelo|cea.com|netshoes|centauro|vivo.com|(^|W)vivo($|W)|tim.com|(^|W)tim brasil|claro.com|oi.com|nubank|itau.com|bradesco|santander|caixa.gov|bb.com|inter.co|c6bank|picpay|mercadopago|infinitepay|pagbank|btg|xp.com|ifood|uber.com|99app|didiglobal|rappi|globo|torcedorpremiado|flamengo|corinthians|palmeiras|natura.|boticario|avon.com|sephora|olx|webmotors|mobiauto|jeep|fiat|honda|toyota|volkswagen|chevrolet|samsung|apple.com|motorola|xiaomi|unimed|hapvida|amil.com|audible|netflix|spotify|disney|hbo|globoplay|kfc|mcdonald|burger king|coca-cola|ambev|heineken|unicesumar|unip.|estacio|anhanguera|cruzeirodosul|faap/i;

// Sinais fortes de infoproduto na página de vendas
const SINAL_INFO = /acesso imediato|acesso vital[ií]cio|garantia (incondicional |total )?de \d+ dias|\d+ dias de garantia|e-?book|b[ôo]nus|[áa]rea de membros|receba .{0,25}e-?mail|compra (100% )?segura|ambiente seguro|acesso ao (curso|conte[úu]do|material)|download imediato|formato digital|material digital|produto digital/gi;
const CHECKOUTS = /pay\.hotmart|hotmart\.com\/(product|pt-br\/marketplace)|go\.hotmart|pay\.kiwify|kiwify\.app|sun\.eduzz|chk\.eduzz|eduzz\.com|pay\.cakto|cakto\.com|perfectpay|monetizze|lastlink|ggcheckout|braip|ticto|greenn|pepper\.com|payt\.|yampi/i;
const PLATAFORMAS = [
  ['Hotmart', /hotmart/i], ['Kiwify', /kiwify/i], ['Eduzz', /eduzz|sun\.eduzz/i], ['Cakto', /cakto/i],
  ['Perfect Pay', /perfectpay/i], ['Monetizze', /monetizze/i], ['Lastlink', /lastlink/i], ['GG Checkout', /ggcheckout/i],
  ['Braip', /braip/i], ['Ticto', /ticto/i], ['Yampi', /yampi/i], ['Pepper', /pepper/i], ['Greenn', /greenn/i],
];

const PLAYERS = [
  ['VTurb', /vturb|converteai|smartplayer/i], ['Panda Video', /pandavideo/i], ['YouTube', /youtube\.com\/embed|youtube-nocookie|youtu\.be/i],
  ['Vimeo', /player\.vimeo/i], ['Wistia', /wistia/i], ['Vidalytics', /vidalytics/i], ['Hotmart Player', /player\.hotmart|hotmart\.com\/embed/i],
  ['ScaleUp', /scaleup/i], ['Bunny', /mediadelivery\.net|b-cdn\.net\/.*\.(mp4|m3u8)/i],
];

const ignorarLP = (u) => !u || /instagram\.com|whatsapp|wa\.me|facebook\.com|fb\.me|m\.me|messenger|t\.me\/|tiktok\.com|apps\.apple|play\.google/i.test(u);
const hoje = new Date().toISOString().slice(0, 10);
const MESES = { jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11 };
const parseData = (s) => { const m = (s || '').match(/(\d+) de (\w{3})\w* de (\d{4})/); return m ? new Date(+m[3], MESES[m[2]] ?? 0, +m[1]) : null; };
const log = (...a) => console.log(new Date().toLocaleTimeString('pt-BR'), ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Extração dos cards (roda dentro da página) ----------
const EXTRAIR = () => {
  const spans = [...document.querySelectorAll('span')].filter((s) => s.textContent.startsWith('Identificação da biblioteca:') && !s.children.length);
  const meta = {}, vistos = new Set();
  for (const s of spans) {
    try {
      let c = s; for (let i = 0; i < 8; i++) c = c.parentElement;
      const fk = Object.keys(c).find((x) => x.startsWith('__reactFiber'));
      let f = c[fk]; for (let i = 0; i < 6; i++) f = f.return;
      const walk = (x, d) => {
        if (!x || typeof x !== 'object' || d > 4) return;
        if (x.ad_archive_id) { meta[x.ad_archive_id] = x; return; }
        for (let i = 0; i < (x.length || 0); i++) walk(x[i], d + 1);
      };
      const lista = f.memoizedProps.adCardsResults;
      if (vistos.has(lista)) continue; vistos.add(lista);
      walk(JSON.parse(JSON.stringify(lista, (k, v) => (k === '__fragmentOwner' || k === '__fragments' ? undefined : v))), 0);
    } catch (e) {}
  }
  return spans.map((s) => {
    let c = s; for (let i = 0; i < 8; i++) c = c.parentElement;
    const t = c.innerText;
    const adId = (t.match(/biblioteca: (\d+)/) || [])[1];
    const r = meta[adId] || {};
    const pageId = r.page_id || null, collation = r.collation_count || 1;
    const anchors = [...c.querySelectorAll('a')];
    let lp = anchors.map((a) => a.href).find((h) => h.includes('l.facebook.com/l.php'));
    if (lp) { try { lp = new URL(lp).searchParams.get('u'); } catch (e) {} }
    const pageA = anchors.find((a) => /facebook\.com\/(\d+|[^/?]+)\/?$/.test(a.href) && a.innerText.trim());
    const video = c.querySelector('video');
    const imgs = [...c.querySelectorAll('img')].map((i) => i.src).filter((x) => x && !/s60x60|_s\d+x\d+|profile/.test(x) && /fbcdn|cdninstagram/.test(x));
    return {
      pageId, adId,
      mult: collation || +((t.match(/(\d+) anúncios usam/) || [])[1] || 1),
      page: pageA ? pageA.innerText.trim() : (t.split('\n').find((l, i, a) => a[i + 1] === 'Patrocinado') || '').trim(),
      start: (t.match(/iniciada em ([^\n]+)/) || [])[1] || null,
      lp, video: !!video, thumb: (video && video.poster) || imgs[0] || null,
      text: (t.split('Patrocinado')[1] || '').replace(/\d+:\d+ \/ \d+:\d+/g, '').trim().slice(0, 400),
    };
  }).filter((x) => x.pageId);
};

async function abrir(page, url) {
  for (let i = 0; i < 2; i++) {
    try { await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 }); return true; } catch (e) { await sleep(3000); }
  }
  return false;
}

async function esperarCards(page, ms = 12000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const ok = await page.evaluate(() => /resultados?|Nenhum anúncio/.test(document.body.innerText)).catch(() => false);
    if (ok) { await sleep(1500); return; }
    await sleep(700);
  }
}

// ---------- Execução ----------
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'msedge', headless: !MOSTRAR });
const ctx = await browser.newContext({ locale: 'pt-BR', viewport: { width: 1400, height: 1000 },
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0' });
const LIB = 'https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&media_type=all';

const historico = fs.existsSync(path.join(DATA, 'historico.json')) ? JSON.parse(fs.readFileSync(path.join(DATA, 'historico.json'), 'utf8')) : {};
const anunciantes = new Map(); // pageId -> agregado

function juntar(cards, origem) {
  for (const c of cards) {
    let a = anunciantes.get(c.pageId);
    if (!a) { a = { pageId: c.pageId, nome: c.page, amostra: 0, lps: {}, inicio: null, criativos: new Map(), textos: [], buscas: new Set() }; anunciantes.set(c.pageId, a); }
    if (!a.nome && c.page) a.nome = c.page;
    if (!a.criativos.has(c.adId)) {
      a.amostra += c.mult;
      a.criativos.set(c.adId, c);
      if (c.text) a.textos.push(c.text);
    }
    if (c.lp && !ignorarLP(c.lp)) a.lps[c.lp] = (a.lps[c.lp] || 0) + c.mult;
    const d = parseData(c.start);
    if (d && (!a.inicio || d < a.inicio)) a.inicio = d;
    if (origem) a.buscas.add(origem);
  }
}

// 1) Buscas por palavra-chave
log(`Etapa 1/3 — ${BUSCAS.length} buscas na Biblioteca de Anúncios`);
{
  const page = await ctx.newPage();
  let zerosSeguidos = 0;
  for (const q of BUSCAS) {
    if (!(await abrir(page, `${LIB}&q=${encodeURIComponent(q)}&search_type=keyword_unordered`))) { log('  falhou:', q); continue; }
    await esperarCards(page);
    for (let i = 0; i < ROLAGENS; i++) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await sleep(2200);
    }
    const cards = await page.evaluate(EXTRAIR).catch(() => []);
    juntar(cards, q);
    log(`  "${q}": ${cards.length} anúncios · ${anunciantes.size} anunciantes no total`);
    if (cards.length === 0 && /login|checkpoint/i.test(page.url())) { log('  ⚠️ A Meta pediu login/verificação. Rode "node minerar.mjs mostrar" e resolva no navegador.'); break; }
    zerosSeguidos = cards.length ? 0 : zerosSeguidos + 1;
    if (zerosSeguidos >= 3) { log('  ⚠️ 3 buscas seguidas sem resultado: a Meta limitou o acesso temporariamente.'); break; }
    await pausa();
  }
  await page.close();
}

if (anunciantes.size < 30) {
  log('❌ Mineração interrompida: a Meta está limitando as buscas agora (acontece após muitas consultas seguidas).');
  log('   Sua biblioteca NÃO foi alterada. Tente de novo em algumas horas.');
  await browser.close();
  process.exit(1);
}

// 2) Contar anúncios ativos de cada anunciante candidato
const acompanhados = Object.entries(historico).filter(([, h]) => h.length && h[h.length - 1].n >= 10).map(([id]) => id);
let candidatos = [...anunciantes.values()].filter((a) => a.amostra >= 2 || Object.keys(a.lps).length).sort((a, b) => b.amostra - a.amostra).slice(0, MAX_CANDIDATOS);
for (const id of acompanhados) if (!candidatos.find((c) => c.pageId === id)) {
  candidatos.push(anunciantes.get(id) || { pageId: id, nome: null, amostra: 0, lps: {}, inicio: null, criativos: new Map(), textos: [], buscas: new Set() });
}
log(`Etapa 2/3 — contando anúncios ativos de ${candidatos.length} anunciantes`);

async function pool(items, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: PARALELO }, async () => {
    const page = await ctx.newPage();
    while (i < items.length) { const it = items[i++]; try { await fn(page, it, i); } catch (e) { log('  erro', e.message.slice(0, 80)); } await pausa(); }
    await page.close();
  }));
}

await pool(candidatos, async (page, a, n) => {
  if (!(await abrir(page, `${LIB}&search_type=page&view_all_page_id=${a.pageId}`))) return;
  await esperarCards(page);
  const r = await page.evaluate(() => {
    const m = document.body.innerText.match(/~?([\d.]+) resultados?/);
    return m ? +m[1].replace(/\./g, '') : (/Nenhum anúncio/.test(document.body.innerText) ? 0 : null);
  });
  a.ativos = r;
  const cards = await page.evaluate(EXTRAIR).catch(() => []);
  const salvaAmostra = a.amostra;
  juntar(cards.map((c) => ({ ...c, pageId: a.pageId })));
  a.amostra = salvaAmostra;
  if (n % 10 === 0) log(`  ${n}/${candidatos.length}`);
});

// Seleciona ofertas: anunciantes com página de destino e pelo menos 5 anúncios ativos
let ofertas = candidatos.filter((a) => a.ativos >= 5 && Object.keys(a.lps).length).sort((a, b) => b.ativos - a.ativos);
log(`Etapa 3/3 — analisando ${ofertas.length} páginas de vendas (VSL, preço, plataforma)`);

await pool(ofertas, async (page, a) => {
  const lp = Object.entries(a.lps).sort((x, y) => y[1] - x[1])[0][0];
  a.lp = lp;
  try {
    await page.goto(lp, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await sleep(6000);
  } catch (e) { a.lpErro = true; }
  if (a.lpErro || CHECKOUTS.test(lp)) { a.temCheckout = a.temCheckout || CHECKOUTS.test(lp); const p = PLATAFORMAS.find(([, re]) => re.test(lp)); if (p) a.plataforma = p[0]; }
  if (a.lpErro) return;
  const info = await page.evaluate(() => {
    const srcs = [...document.querySelectorAll('iframe,script,video,source,link')].map((e) => e.src || e.href || '').join(' ');
    const tags = [...document.querySelectorAll('*')].map((e) => e.tagName.toLowerCase()).filter((t) => t.includes('-')).join(' ');
    const html = document.documentElement.outerHTML.slice(0, 400000);
    const links = [...document.querySelectorAll('a')].map((x) => x.href).join(' ');
    const txt = document.body ? document.body.innerText : '';
    const precos = [...txt.matchAll(/R\$\s?(\d{1,4}(?:\.\d{3})*(?:,\d{2})?)/g)].map((m) => +m[1].replace(/\./g, '').replace(',', '.')).filter((v) => v > 0 && v < 5000);
    return { titulo: document.title, url: location.href, srcs, tags, html, links, temVideo: !!document.querySelector('video'), precos, txt: txt.slice(0, 1500), txtLongo: txt.slice(0, 20000) };
  }).catch(() => null);
  if (!info) return;
  a.lpFinal = info.url;
  a.titulo = info.titulo;
  const alvo = info.srcs + ' ' + info.tags + ' ' + info.html;
  const player = PLAYERS.find(([, re]) => re.test(alvo));
  a.vsl = !!player || info.temVideo;
  a.player = player ? player[0] : (info.temVideo ? 'Vídeo nativo' : null);
  const alvoCheckout = info.url + ' ' + info.links + ' ' + lp + ' ' + (info.html.match(/https?:\/\/[^"'\s<>]+/g) || []).filter((u) => CHECKOUTS.test(u)).join(' ');
  const plat = PLATAFORMAS.find(([, re]) => CHECKOUTS.test(alvoCheckout) && re.test(alvoCheckout.split(' ').filter((u) => CHECKOUTS.test(u)).join(' ')));
  a.temCheckout = CHECKOUTS.test(alvoCheckout);
  a.sinais = [...new Set((info.txtLongo.match(SINAL_INFO) || []).map((x) => x.toLowerCase().slice(0, 14)))].length;
  a.plataforma = plat ? plat[0] : null;
  a.precos = [...new Set(info.precos)].sort((x, y) => x - y);
  a.lpTexto = info.txt;
  try { await page.screenshot({ path: path.join(THUMBS, `lp_${a.pageId}.jpg`), type: 'jpeg', quality: 55, clip: { x: 0, y: 0, width: 1280, height: 900 } }); a.print = `thumbs/lp_${a.pageId}.jpg`; } catch (e) {}
});

// Baixa miniaturas dos criativos (os links do Facebook expiram)
for (const a of ofertas) {
  a.top = [...a.criativos.values()].sort((x, y) => y.mult - x.mult).slice(0, 4);
  for (const c of a.top) {
    if (!c.thumb) continue;
    const f = path.join(THUMBS, `ad_${c.adId}.jpg`);
    if (!fs.existsSync(f)) { try { const r = await ctx.request.get(c.thumb, { timeout: 15000 }); if (r.ok()) fs.writeFileSync(f, await r.body()); } catch (e) {} }
    if (fs.existsSync(f)) c.img = `thumbs/ad_${c.adId}.jpg`;
  }
}
await browser.close();

// ---------- Monta o resultado ----------
const nicho = (txt) => { let best = ['Outros', 0]; for (const [nm, re] of NICHOS) { const g = new RegExp(re.source, 'giu'); const c = (txt.match(g) || []).length; if (c > best[1]) best = [nm, c]; } return best[0]; };
// Só infoprodutos: checkout de plataforma, ou 2+ sinais fortes com preço até R$ 197
const ehInfo = (a) => {
  const pb = (a.precos || []).some((p) => p >= 5 && p <= 197);
  if (a.ativos > 3000 && !a.temCheckout) return false; // grandes marcas
  if (MARCAS.test((a.lpFinal || a.lp || "") + " " + (a.nome || ""))) return false;
  return a.temCheckout || a.sinais >= 2 || (a.sinais >= 1 && pb) || (a.vsl && a.sinais >= 1);
};
fs.writeFileSync(path.join(DATA, 'diagnostico.json'), JSON.stringify(ofertas.map((a) => ({ nome: a.nome, ativos: a.ativos, lp: a.lp, checkout: a.temCheckout, sinais: a.sinais, precos: (a.precos || []).slice(0, 5), vsl: a.vsl, info: ehInfo(a) })), null, 1));
const descartadas = ofertas.filter((a) => !ehInfo(a)).length;
ofertas = ofertas.filter(ehInfo);
const lista = ofertas.map((a) => {
  const h = historico[a.pageId] || [];
  const anterior = [...h].reverse().find((x) => x.d !== hoje);
  const hist = h.filter((x) => x.d !== hoje).concat([{ d: hoje, n: a.ativos }]).slice(-60);
  historico[a.pageId] = hist;
  const dias = a.inicio ? Math.round((Date.now() - a.inicio) / 864e5) : null;
  const precoBaixo = (a.precos || []).filter((p) => p >= 5 && p <= 197);
  const preco = precoBaixo.length ? precoBaixo[0] : null;
  const textoTudo = [a.titulo, a.titulo, ...a.textos, a.lpTexto].join(' ');
  return {
    id: a.pageId, nome: a.nome, ativos: a.ativos, delta: anterior ? a.ativos - anterior.n : null, desde: anterior?.d || null,
    hist: hist.map((x) => x.n), dias, lp: a.lpFinal || a.lp, titulo: a.titulo || '', vsl: !!a.vsl, player: a.player || null,
    plataforma: a.plataforma, preco, precos: (a.precos || []).slice(0, 6), lowTicket: preco !== null && preco <= 147,
    nicho: nicho(textoTudo), print: a.print || null,
    biblioteca: `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&view_all_page_id=${a.pageId}`,
    criativos: (a.top || []).map((c) => ({ id: c.adId, img: c.img || null, video: c.video, texto: c.text.slice(0, 220), mult: c.mult })),
  };
});

fs.writeFileSync(path.join(DATA, 'historico.json'), JSON.stringify(historico));
const saida = { atualizadoEm: new Date().toISOString(), buscas: BUSCAS.length, anunciantesVistos: anunciantes.size, descartadas, ofertas: lista };
fs.writeFileSync(path.join(DATA, 'ofertas.json'), JSON.stringify(saida, null, 1));
const tpl = fs.readFileSync(path.join(DIR, 'modelo.html'), 'utf8');
fs.writeFileSync(path.join(SITE, 'index.html'), tpl.replace('/*__DADOS__*/null', JSON.stringify(saida).replace(/</g, '\\u003c')));
// Apaga imagens que não são mais usadas (mantém o site leve)
const usadas = new Set(lista.flatMap((o) => [o.print, ...o.criativos.map((c) => c.img)]).filter(Boolean).map((p) => path.basename(p)));
for (const arq of fs.readdirSync(THUMBS)) if (!usadas.has(arq)) fs.unlinkSync(path.join(THUMBS, arq));
log(`Pronto: ${lista.length} ofertas (${lista.filter((o) => o.vsl).length} com VSL). `);
