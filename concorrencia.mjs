// ANÁLISE DE CONCORRÊNCIA INTERNACIONAL (buscas reais na Biblioteca de Anúncios)
//   ID=<id da oferta> PAISES="US,MX,ES" TERMOS="termo 1, termo 2" node concorrencia.mjs
// Sem TERMOS, usa as sementes equivalentes do nicho no idioma de cada país (catálogo lib/nichos.mjs).
// Resultado em data/concorrencia.json, com as palavras usadas, o país e a data. Nada é estimado.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirFonte, pausa, linkBiblioteca } from './lib/fonte-meta.mjs';
import { analisarPagina } from './lib/pagina.mjs';
import { classificar } from './lib/classificar.mjs';
import { PAISES, GRUPOS_PAISES, NICHOS } from './lib/nichos.mjs';
import { chaveOferta, metricas, nivelConcorrencia } from './lib/oferta.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ARQ = (n) => path.join(DIR, 'data', n);
const ler = (f, p) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return p; } };
const ignorarLP = (u) => !u || /instagram\.com|whatsapp|wa\.me|facebook\.com|fb\.me|m\.me|t\.me\/|tiktok\.com|apps\.apple|play\.google/i.test(u);

const id = process.env.ID;
const base = ler(ARQ('ofertas.json'), { ofertas: [], pendentes: [] });
const oferta = [...base.ofertas, ...(base.pendentes || [])].find((o) => o.id === id);
if (!oferta) { console.error(`Oferta ${id} não encontrada`); process.exit(1); }

const lista = (s) => (s || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
let paises = lista(process.env.PAISES || 'US,MX,ES').flatMap((p) => GRUPOS_PAISES[p] || [p.toUpperCase()]).filter((p) => PAISES[p] && !(oferta.paises || []).includes(p)).slice(0, 6);
const termosUsuario = lista(process.env.TERMOS).slice(0, 6);

const fonte = await abrirFonte();
const page = await fonte.pagina();
const resultado = { oferta: oferta.produto, nicho: oferta.nicho, data: new Date().toISOString(), paises: [] };
try {
  for (const pais of paises) {
    const lang = PAISES[pais].idiomas[0];
    const termos = termosUsuario.length ? termosUsuario : (NICHOS[oferta.nicho]?.[lang] || []).slice(0, 4);
    const r = { pais, nome: PAISES[pais].nome, idioma: lang, buscas: [], ofertas: [] };
    if (!termos.length) { r.nivel = 'Dados insuficientes'; r.obs = `sem termos equivalentes no idioma ${lang}: informe termos manualmente`; resultado.paises.push(r); continue; }
    const grupos = {};
    let ok = 0;
    for (const q of termos) {
      const b = await fonte.buscar({ q, pais, rolagens: 5, page });
      r.buscas.push({ q, anuncios: b.cards.length, total: b.total, link: linkBiblioteca.busca(q, pais) });
      if (b.total != null || b.cards.length) ok++;
      for (const c of b.cards) {
        if (ignorarLP(c.lp)) continue;
        const k = chaveOferta(c.lp); if (!k) continue;
        (grupos[k] ||= { chave: k, lp: c.lp, anunciante: c.pagina, pageId: c.pageId, cards: [] }).cards.push(c);
      }
      await pausa();
    }
    // Só ofertas com 2+ anúncios e página validada como infoproduto contam como concorrentes equivalentes
    const candidatos = Object.values(grupos).filter((g) => g.cards.reduce((s, c) => s + c.mult, 0) >= 2).sort((a, b) => b.cards.length - a.cards.length).slice(0, 10);
    for (const g of candidatos) {
      const p = await analisarPagina(fonte.ctx, page, g.lp, {});
      if (p.erro) { r.ofertas.push({ chave: g.chave, anunciante: g.anunciante, anuncios: metricas(g.cards).anunciosAmostra, status: 'página inacessível', lp: g.lp }); continue; }
      const c = classificar({ texto: p.texto, anuncios: g.cards.map((x) => x.texto).join(' '), url: p.url, nome: g.anunciante, html: p.html, links: p.links, menu: p.menu, checkoutUrls: p.checkouts.join(' ') });
      r.ofertas.push({ chave: g.chave, titulo: p.titulo, anunciante: g.anunciante, anuncios: metricas(g.cards).anunciosAmostra, status: c.info ? 'infoproduto' : 'descartada', motivo: c.motivo, funil: c.funil, preco: p.preco, lp: p.url, biblioteca: linkBiblioteca.anunciante(g.pageId, pais) });
      console.log(`${pais} ${g.chave}: ${c.info ? 'infoproduto' : c.motivo}`);
    }
    r.equivalentes = r.ofertas.filter((o) => o.status === 'infoproduto').length;
    r.nivel = nivelConcorrencia(r.equivalentes, ok > 0);
    resultado.paises.push(r);
    console.log(`${pais}: ${r.nivel} (${r.equivalentes} ofertas equivalentes)`);
  }
} finally { await fonte.fechar(); }

// Resumo: o país com MENOS concorrência entre os que têm dados
const ordem = ['Nenhuma oferta equivalente encontrada na busca', 'Baixa concorrência observada', 'Concorrência moderada', 'Alta concorrência'];
const comDados = resultado.paises.filter((p) => ordem.includes(p.nivel));
resultado.resumo = comDados.length ? ordem[Math.min(...comDados.map((p) => ordem.indexOf(p.nivel)))] : 'Dados insuficientes';
resultado.melhorPais = comDados.sort((a, b) => ordem.indexOf(a.nivel) - ordem.indexOf(b.nivel))[0]?.pais || null;
const tudo = ler(ARQ('concorrencia.json'), {});
tudo[id] = resultado;
fs.writeFileSync(ARQ('concorrencia.json'), JSON.stringify(tudo));
console.log('Resumo:', resultado.resumo);
