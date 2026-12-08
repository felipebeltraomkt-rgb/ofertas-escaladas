// Ações do painel gravadas no banco: descartar (com motivo → aprendizado), monitorar, favoritar, restaurar.
//   TIPO=descartar CHAVE=<chave da oferta> MOTIVO="produto físico" node acao.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ARQ = (n) => path.join(DIR, 'data', n);
const ler = (f, p) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return p; } };
const gravar = (n, o) => fs.writeFileSync(ARQ(n), JSON.stringify(o));

// Motivos que ensinam o minerador a não trazer mais ofertas daquele site/anunciante
export const MOTIVOS_BLOQUEIO_HOST = /físico|dropshipping|e-commerce|loja|marca|não é infoproduto|app|saas|serviço|suplemento|irrelevante/i;

export function aplicarAcao({ tipo, chave, motivo = '' }, { feedback, aprendizado, ofertas }) {
  feedback.descartes ||= []; feedback.monitoradas ||= []; feedback.favoritas ||= [];
  const hoje = new Date().toISOString();
  const o = [...ofertas.ofertas, ...(ofertas.pendentes || [])].find((x) => x.chave === chave);
  const tira = (lista) => lista.filter((x) => x.chave !== chave);
  if (tipo === 'descartar') {
    feedback.descartes = tira(feedback.descartes);
    feedback.descartes.push({ chave, motivo, data: hoje, titulo: o?.produto || o?.titulo || chave, anunciantes: (o?.anunciantes || []).map((a) => a.pageId) });
    if (MOTIVOS_BLOQUEIO_HOST.test(motivo)) {
      const host = chave.split(/[/?]/)[0];
      if (!/hotmart|kiwify|eduzz|hub\.la|monetizze|cakto|vercel\.app|netlify\.app|wixsite|webflow\.io|pages\.dev|github\.io/.test(host) && !aprendizado.hostsBloqueados.includes(host)) aprendizado.hostsBloqueados.push(host);
      if (/anunciante|marca/i.test(motivo)) for (const p of (o?.anunciantes || []).map((a) => a.pageId)) if (!aprendizado.paginasBloqueadas.includes(p)) aprendizado.paginasBloqueadas.push(p);
    }
    (aprendizado.motivos ||= {})[motivo] = (aprendizado.motivos[motivo] || 0) + 1;
    ofertas.ofertas = tira(ofertas.ofertas);
    ofertas.pendentes = tira(ofertas.pendentes || []);
    if (o) (ofertas.descartadas ||= []).unshift({ ...o, descarteMotivo: motivo, descarteData: hoje });
    ofertas.descartadas = (ofertas.descartadas || []).slice(0, 200);
  } else if (tipo === 'restaurar') {
    feedback.descartes = tira(feedback.descartes);
    const d = (ofertas.descartadas || []).find((x) => x.chave === chave);
    ofertas.descartadas = tira(ofertas.descartadas || []);
    if (d) { delete d.descarteMotivo; delete d.descarteData; ofertas.ofertas.push(d); }
  } else if (tipo === 'monitorar') { if (!feedback.monitoradas.find((x) => x.chave === chave)) feedback.monitoradas.push({ chave, data: hoje }); }
  else if (tipo === 'desmonitorar') feedback.monitoradas = tira(feedback.monitoradas);
  else if (tipo === 'favoritar') { if (!feedback.favoritas.find((x) => x.chave === chave)) feedback.favoritas.push({ chave, data: hoje }); }
  else if (tipo === 'desfavoritar') feedback.favoritas = tira(feedback.favoritas);
  else throw new Error('ação desconhecida: ' + tipo);
  return { feedback, aprendizado, ofertas };
}

// Configurações do painel: só campos conhecidos e valores dentro de limites
export function validarConfig(v) {
  const c = {};
  if ([0, 1, 3, 6, 12, 24].includes(+v.intervaloHoras)) c.intervaloHoras = +v.intervaloHoras;
  if (typeof v.paises === 'string' && /^[A-Za-z ,çãéêíóú]{2,200}$/.test(v.paises)) c.paises = v.paises;
  if (typeof v.nichos === 'string' && v.nichos.length < 400) c.nichos = v.nichos;
  if (['rapida', 'completa'].includes(v.modo)) c.modo = v.modo;
  if (v.faixas && typeof v.faixas === 'object') {
    c.faixas = {};
    for (const k of ['BR', 'LATAM', 'US', 'EU']) {
      const f = v.faixas[k];
      if (f && +f.min >= 0 && +f.max > +f.min && +f.max < 10000) c.faixas[k] = { moeda: { BR: 'BRL', EU: 'EUR' }[k] || 'USD', min: +f.min, max: +f.max };
    }
  }
  if (v.pesos && typeof v.pesos === 'object') {
    c.pesos = {};
    for (const [k, n] of Object.entries(v.pesos)) if (/^[a-z]+$/.test(k) && +n >= 0 && +n <= 100) c.pesos[k] = +n;
  }
  return c;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.env.TIPO === 'config') {
    const atual = ler(ARQ('config.json'), {});
    const nova = { ...atual, ...validarConfig(JSON.parse(process.env.VALOR || '{}')) };
    fs.writeFileSync(ARQ('config.json'), JSON.stringify(nova, null, 1));
    console.log('Configurações salvas:', JSON.stringify(nova));
    process.exit(0);
  }
  const r = aplicarAcao({ tipo: process.env.TIPO, chave: process.env.CHAVE, motivo: process.env.MOTIVO || '' }, {
    feedback: ler(ARQ('feedback.json'), {}), aprendizado: ler(ARQ('aprendizado.json'), { hostsBloqueados: [], paginasBloqueadas: [] }),
    ofertas: ler(ARQ('ofertas.json'), { ofertas: [], pendentes: [] }),
  });
  gravar('feedback.json', r.feedback); gravar('aprendizado.json', r.aprendizado); gravar('ofertas.json', r.ofertas);
  console.log(`Ação "${process.env.TIPO}" aplicada em ${process.env.CHAVE}`);
}
