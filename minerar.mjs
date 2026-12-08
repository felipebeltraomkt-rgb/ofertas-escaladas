// MINERADOR DE INFOPRODUTOS LOW TICKET COM SINAIS DE ESCALA
//
// Etapas (cada uma é um passo separado no GitHub Actions → progresso real no painel):
//   node minerar.mjs descoberta     Buscando novos anúncios (sementes por país/idioma/nicho)
//   node minerar.mjs identificacao  Identificando ofertas (anunciantes → anúncios agrupados por oferta)
//   node minerar.mjs validacao      Validando páginas de vendas + eliminando irrelevantes + mineração profunda
//   node minerar.mjs escala         Analisando sinais de escala (medição por OFERTA, não por anunciante)
//   node minerar.mjs banco          Atualizando banco de dados (histórico, score, site)
//   node minerar.mjs tudo           Todas em sequência (uso local)
//
// Configuração por variáveis: PAISES="BR,MX,US" NICHOS="Religião e espiritualidade" TERMOS="..." MODO=rapida|completa
// Regra de ouro: nada é inventado. Sem dado → "não identificado" / "pendente".
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// FONTE_TESTE: fonte simulada, usada SOMENTE pelos testes automatizados (test/), nunca no painel
const { abrirFonte, pausa, linkBiblioteca } = process.env.FONTE_TESTE ? await import('./test/fonte-teste.mjs') : await import('./lib/fonte-meta.mjs');
import { analisarPagina } from './lib/pagina.mjs';
import { classificar, marcaPessoal, idioma } from './lib/classificar.mjs';
import { FAIXAS } from './lib/precos.mjs';
import { PAISES, GRUPOS_PAISES, gerarBuscas, detectarNicho, NICHOS } from './lib/nichos.mjs';
import { chaveOferta, idOferta, termoDaOferta, hostDe, hostCompartilhado, metricas, nivelEscala } from './lib/oferta.mjs';
import { calcularScore } from './lib/score.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.env.DADOS_DIR || path.join(DIR, 'data');
const SITE = process.env.SITE_DIR || path.join(DIR, 'site');
const THUMBS = path.join(SITE, 'thumbs');
const ESTADO = path.join(process.env.ESTADO_DIR || path.join(DIR, '.estado'), 'estado.json');
for (const d of [DATA, THUMBS, path.dirname(ESTADO)]) fs.mkdirSync(d, { recursive: true });

const ETAPA = process.argv[2] || 'tudo';
const MOSTRAR = process.argv.includes('mostrar');
const ler = (f, padrao) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return padrao; } };
const gravar = (f, obj) => fs.writeFileSync(f, JSON.stringify(obj));
const lerDados = (nome, padrao) => ler(path.join(DATA, nome), padrao);
const gravarDados = (nome, obj) => gravar(path.join(DATA, nome), obj);
const ignorarLP = (u) => !u || /instagram\.com|whatsapp|wa\.me|facebook\.com|fb\.me|m\.me|messenger|t\.me\/|tiktok\.com|apps\.apple|play\.google|youtube\.com\/(watch|@|channel)|linktr\.ee/i.test(u);

// ---------- Estado entre etapas ----------
// Configurações salvas no painel (data/config.json) valem quando a mineração não informa outra coisa
export const CONFIG_PADRAO = { intervaloHoras: 6, paises: 'BR', nichos: 'Todos', modo: 'rapida', faixas: FAIXAS };
const CFG_PAINEL = { ...CONFIG_PADRAO, ...ler(path.join(DATA, 'config.json'), {}) };
function config() {
  const lista = (s) => (s || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  let paises = lista(process.env.PAISES || CFG_PAINEL.paises).flatMap((p) => GRUPOS_PAISES[p] || [p.toUpperCase()]).filter((p) => PAISES[p]);
  if (!paises.length) paises = ['BR'];
  const completo = /complet/i.test(process.env.MODO || CFG_PAINEL.modo);
  return {
    paises, nichos: lista(process.env.NICHOS || CFG_PAINEL.nichos), termos: lista(process.env.TERMOS).slice(0, 20), completo,
    maxBuscas: +process.env.MAX_BUSCAS || (completo ? 70 : 36), maxAnunciantes: +process.env.MAX_ANUNCIANTES || (completo ? 400 : 220), minAnunciante: 3,
    limiteMin: +process.env.LIMITE_MIN || (completo ? 160 : 110), gatilho: process.env.GATILHO || 'manual', faixas: { ...FAIXAS, ...(CFG_PAINEL.faixas || {}) },
  };
}
let E = ler(ESTADO, null);
if (!E || ETAPA === 'descoberta' || ETAPA === 'tudo') E = { config: config(), inicio: Date.now(), eventos: [], anunciantes: {}, ofertas: {}, buscasFeitas: [] };
const minutos = () => (Date.now() - E.inicio) / 60000;
const salvar = () => gravar(ESTADO, E);
function log(tipo, msg) {
  const linha = { t: new Date().toISOString(), tipo, msg };
  E.eventos.push(linha);
  console.log(`${new Date().toLocaleTimeString('pt-BR')} [${tipo}] ${msg}`);
}

function juntar(cards, pais, busca) {
  for (const c of cards) {
    const a = (E.anunciantes[c.pageId + '|' + pais] ||= { pageId: c.pageId, pais, nome: c.pagina, cards: {}, buscas: [] });
    if (!a.nome && c.pagina) a.nome = c.pagina;
    a.cards[c.adId] ||= { adId: c.adId, grupo: c.grupo, mult: c.mult, inicio: c.inicio, lp: c.lp, texto: (c.texto || '').slice(0, 300), thumb: c.thumb, video: c.video, pageId: c.pageId, pais };
    if (busca && !a.buscas.includes(busca)) a.buscas.push(busca);
  }
}
const amostra = (a) => Object.values(a.cards).reduce((s, c) => s + (c.mult || 1), 0);

// ---------- Etapa A: descoberta ----------
async function descoberta(fonte, buscasExtras) {
  const cfg = E.config;
  const porPais = Math.max(4, Math.floor(cfg.maxBuscas / cfg.paises.length));
  let semResultado = 0, totalCards = 0;
  for (const pais of cfg.paises) {
    const buscas = buscasExtras ? buscasExtras.filter((b) => b.pais === pais) : gerarBuscas({ nichos: cfg.nichos, termos: cfg.termos, idiomas: PAISES[pais].idiomas, completo: cfg.completo, rodada: lerDados("execucoes.json", []).filter((x) => x.status === "concluída").length }).slice(0, porPais);
    if (!buscas.length) continue;
    log('etapa', `Consultando anúncios em ${PAISES[pais].nome}: ${buscas.length} buscas`);
    for (const b of buscas) {
      if (minutos() > cfg.limiteMin * 0.35 && !buscasExtras) { log('aviso', 'Tempo de descoberta esgotado; seguindo com o que foi encontrado'); break; }
      const r = await fonte.buscar({ q: b.q, pais, rolagens: cfg.completo ? 12 : 8 });
      E.buscasFeitas.push({ q: b.q, pais, lang: b.lang, anuncios: r.cards.length, total: r.total, data: new Date().toISOString() });
      juntar(r.cards, pais, b.q); totalCards += r.cards.length;
      log('busca', `"${b.q}" (${pais}): ${r.cards.length} anúncios carregados${r.total != null ? ` de ~${r.total}` : ''}`);
      semResultado = r.cards.length ? 0 : semResultado + 1;
      if (semResultado >= 3) { log('erro', `3 buscas seguidas sem resultado em ${pais}: a fonte está limitando o acesso agora`); break; }
      await pausa();
    }
  }
  return totalCards;
}

// ---------- Etapa C: identificação e agrupamento por oferta ----------
async function identificacao(fonte, soNovos) {
  const cfg = E.config;
  const biblioteca = lerDados('ofertas.json', { ofertas: [] }).ofertas;
  const conhecidas = new Set(biblioteca.map((o) => o.chave));
  const reprovados = lerDados('reprovados.json', {});
  const aprendizado = lerDados('aprendizado.json', { hostsBloqueados: [], paginasBloqueadas: [] });
  const recente = (d) => d && (Date.now() - new Date(d)) / 864e5 < 14;

  let lista = Object.values(E.anunciantes).filter((a) => !a.contado && (!soNovos || soNovos.has(a.pageId + '|' + a.pais)))
    .filter((a) => !aprendizado.paginasBloqueadas.includes(a.pageId))
    .filter((a) => Object.values(a.cards).some((c) => !ignorarLP(c.lp)) || amostra(a) >= 2)
    .sort((x, y) => amostra(y) - amostra(x)).slice(0, cfg.maxAnunciantes);
  log('etapa', `Identificando ofertas: conferindo ${lista.length} anunciantes`);

  let i = 0;
  const trabalhar = async () => {
    const page = await fonte.pagina();
    while (i < lista.length) {
      const a = lista[i++];
      if (minutos() > cfg.limiteMin * 0.6) break;
      const r = await fonte.anunciante({ pageId: a.pageId, pais: a.pais, rolagens: 1, page });
      a.contado = true; a.totalAnunciante = r.total;
      if (r.cards.length) juntar(r.cards.map((c) => ({ ...c, pageId: a.pageId })), a.pais);
      if (i % 25 === 0) log('progresso', `${i}/${lista.length} anunciantes conferidos`);
      await pausa();
    }
  };
  await Promise.all([trabalhar(), trabalhar()]);

  // Agrupa anúncios por oferta (URL de destino normalizada), juntando anunciantes diferentes
  let novas = 0, ignoradas = 0;
  for (const a of lista.filter((x) => x.contado && (x.totalAnunciante ?? 0) >= cfg.minAnunciante)) {
    const grupos = {};
    for (const c of Object.values(a.cards)) {
      if (ignorarLP(c.lp)) continue;
      const k = chaveOferta(c.lp); if (!k) continue;
      (grupos[k] ||= []).push(c);
    }
    for (const [k, cards] of Object.entries(grupos)) {
      if (conhecidas.has(k)) continue; // já está na biblioteca: será reconferida na etapa de escala
      if (aprendizado.hostsBloqueados.includes(hostDe(k))) { ignoradas++; continue; }
      if (reprovados[k] && recente(reprovados[k].data)) { ignoradas++; continue; }
      const o = (E.ofertas[k + '|' + a.pais] ||= { chave: k, pais: a.pais, lp: cards[0].lp, anunciantes: {}, cards: {} });
      o.anunciantes[a.pageId] = { nome: a.nome, total: a.totalAnunciante };
      for (const c of cards) o.cards[c.adId] = c;
      if (!o.status) { o.status = 'candidata'; novas++; }
    }
  }
  // Só seguem ofertas com pelo menos 2 veiculações na amostra (1 anúncio isolado = teste)
  for (const o of Object.values(E.ofertas)) if (o.status === 'candidata' && Object.values(o.cards).reduce((s, c) => s + c.mult, 0) < 2) o.status = 'poucos anúncios';
  log('etapa', `${novas} ofertas candidatas identificadas (${ignoradas} já reprovadas antes ou bloqueadas pelo seu feedback)`);
}

// ---------- Etapa D: validação das páginas ----------
function faixaPara(pais, moeda) {
  const regiao = PAISES[pais]?.regiao; const F = E.config.faixas || FAIXAS;
  if (moeda === 'BRL') return F.BR;
  if (moeda === 'USD') return regiao === 'LATAM' ? F.LATAM : F.US;
  if (moeda === 'EUR' || moeda === 'GBP') return F.EU;
  return null;
}
async function validacao(fonte) {
  const cfg = E.config;
  const fila = Object.values(E.ofertas).filter((o) => o.status === 'candidata')
    .sort((x, y) => Object.keys(y.cards).length - Object.keys(x.cards).length);
  log('etapa', `Validando ${fila.length} páginas de vendas`);
  const cache = {};
  let i = 0;
  const trabalhar = async () => {
    const page = await fonte.pagina();
    while (i < fila.length) {
      const o = fila[i++];
      if (minutos() > cfg.limiteMin * 0.85) { o.status = 'pendente'; o.motivo = 'não validada por falta de tempo nesta mineração'; continue; }
      const id = idOferta(o.chave);
      const p = cache[o.chave] ||= await analisarPagina(fonte.ctx, page, o.lp, { screenshot: path.join(THUMBS, `lp_${id}.jpg`) });
      const anuncios = Object.values(o.cards).map((c) => c.texto).join(' \n ');
      if (p.erro) { o.status = 'pendente'; o.motivo = `página inacessível (${p.erro})`; log('pendente', `${o.chave}: ${o.motivo}`); continue; }
      const c = classificar({ texto: p.texto, anuncios, url: p.url + ' ' + o.lp, nome: Object.values(o.anunciantes)[0]?.nome || '', html: p.html, links: p.links, menu: p.menu, checkoutUrls: p.checkouts.join(' ') });
      Object.assign(o, {
        id, urlFinal: p.url, titulo: p.titulo, funil: c.funil, vsl: c.vsl, player: c.player, tipo: c.tipo, sinais: c.sinais,
        duracao: c.vsl ? p.duracao : null, checkout: p.checkout, plataforma: p.plataforma, preco: p.preco, precoFonte: p.precoFonte,
        print: p.print ? `thumbs/lp_${id}.jpg` : null, og: p.og, idiomaOferta: idioma(p.texto) || idioma(anuncios), idiomaAnuncio: idioma(anuncios),
        resumo: p.texto.replace(/\s+/g, ' ').slice(0, 400), motivo: c.motivo,
      });
      o.classe = { info: c.info, motivo: c.motivo };
      o.status = 'analisada';
      if (c.vsl) log('vsl', `VSL identificada (${c.player || 'vídeo'}${p.duracao ? `, ${Math.round(p.duracao / 60)} min` : ', duração não identificada'}): ${o.chave}`);
      if (i % 20 === 0) log('progresso', `${i}/${fila.length} páginas analisadas`);
    }
  };
  await Promise.all([trabalhar(), trabalhar()]);
}

// ---------- Eliminação: aplica o filtro de infoproduto, a faixa de preço e o seu feedback ----------
function eliminacao() {
  const aprendizado = lerDados('aprendizado.json', { hostsBloqueados: [], paginasBloqueadas: [] });
  const feedback = lerDados('feedback.json', { descartes: [] });
  const descartadas = new Set((feedback.descartes || []).map((d) => d.chave));
  const fila = Object.values(E.ofertas).filter((o) => o.status === 'analisada');
  let aprov = 0, elim = 0, pend = 0;
  for (const o of fila) {
    const remove = (motivo) => { o.status = 'reprovada'; o.motivo = motivo; elim++; log('descarte', `${o.titulo || o.chave}: ${motivo}`); if (o.print) try { fs.unlinkSync(path.join(SITE, o.print)); } catch (e) {} };
    const pendente = (motivo) => { o.status = 'pendente'; o.motivo = motivo; pend++; log('pendente', `${o.titulo || o.chave}: ${motivo}`); };
    if (descartadas.has(o.chave)) { remove('descartada por você antes'); continue; }
    if (aprendizado.hostsBloqueados.includes(hostDe(o.chave))) { remove('site bloqueado pelo seu feedback'); continue; }
    if (!o.classe.info) { if (o.classe.motivo.includes('pendente')) pendente(o.classe.motivo); else remove(o.classe.motivo); continue; }
    if (!o.preco) { pendente('infoproduto identificado, mas preço não identificado'); continue; }
    const faixa = faixaPara(o.pais, o.preco.moeda);
    if (!faixa) { pendente(`preço em ${o.preco.moeda} (moeda sem faixa configurada)`); continue; }
    if (o.preco.valor < faixa.min || o.preco.valor > faixa.max) { remove(`fora da faixa low ticket (${o.preco.moeda} ${o.preco.valor}; faixa ${faixa.min}–${faixa.max})`); continue; }
    o.status = 'aprovada'; aprov++;
    log('aprovada', `Oferta aprovada: ${o.titulo || o.chave} · ${o.funil} · ${o.tipo} · ${o.preco.moeda} ${o.preco.valor} (${o.precoFonte})`);
  }
  // Mesma oferta em domínios diferentes (mesmo link de checkout) = UMA oferta: junta anúncios e anunciantes
  const porCheckout = {};
  for (const o of Object.values(E.ofertas).filter((x) => x.status === 'aprovada' && x.checkout)) {
    const k = chaveOferta(o.checkout) + '|' + o.pais;
    const prim = porCheckout[k];
    if (!prim) { porCheckout[k] = o; continue; }
    Object.assign(prim.cards, o.cards); Object.assign(prim.anunciantes, o.anunciantes);
    (prim.dominios ||= [prim.chave]).push(o.chave);
    o.status = 'duplicada'; o.motivo = `mesma oferta que ${prim.chave} (mesmo checkout)`; aprov--;
    log('etapa', `${o.chave} é a mesma oferta que ${prim.chave} (mesmo checkout): agrupadas`);
  }
  log('etapa', `Eliminação: ${aprov} aprovadas, ${elim} eliminadas, ${pend} pendentes de validação`);
}

// ---------- Etapa B: mineração profunda (bola de neve) ----------
function termosDaCopy(o) {
  const textos = Object.values(o.cards).sort((a, b) => b.mult - a.mult).map((c) => c.texto);
  const termos = new Set();
  for (const t of textos.slice(0, 3)) {
    const frase = (t || '').split(/[\n.!?]/).map((s) => s.replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim()).find((s) => s.split(' ').length >= 4);
    if (frase) termos.add(frase.split(' ').slice(0, 5).join(' ').toLowerCase());
    for (const m of (t || '').matchAll(/["“«]([^"”»]{6,40})["”»]/g)) termos.add(m[1].toLowerCase()); // nomes de métodos entre aspas
  }
  const tit = (o.titulo || '').split(/[|–-]/)[0].replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (tit.split(' ').length >= 2) termos.add(tit.toLowerCase().split(' ').slice(0, 5).join(' '));
  return [...termos].filter((t) => t.length >= 10);
}

// ---------- Etapa E: escala (medida por oferta) ----------
async function medirOferta(fonte, page, chave, pais, cardsAnunciante) {
  const termo = termoDaOferta(chave);
  const r = await fonte.buscar({ q: termo, pais, exata: true, rolagens: 5, page });
  const daOferta = r.cards.filter((c) => {
    const k = chaveOferta(c.lp || '');
    return k && (k === chave || (!hostCompartilhado(chave) && hostDe(k) === hostDe(chave)));
  });
  if (daOferta.length) {
    const m = metricas(daOferta);
    const proporcao = daOferta.length / Math.max(1, r.cards.length);
    const exato = r.total != null && proporcao >= 0.7;
    return { ...m, ativos: exato ? Math.max(r.total, m.anunciosAmostra) : m.anunciosAmostra, ativosAprox: exato, ativosMinimo: !exato, termoMedicao: termo, cardsAmostra: daOferta };
  }
  // A busca não devolveu anúncios com esse destino: usa o que foi visto na página do anunciante (mínimo)
  if (cardsAnunciante?.length) { const m = metricas(cardsAnunciante); return { ...m, ativos: m.anunciosAmostra, ativosMinimo: true, termoMedicao: null, cardsAmostra: cardsAnunciante }; }
  return { ativos: null, erro: r.erro || 'sem anúncios encontrados para a oferta' };
}

async function escala(fonte) {
  const cfg = E.config;
  const novas = Object.values(E.ofertas).filter((o) => o.status === 'aprovada' || o.status === 'pendente');
  const biblioteca = lerDados('ofertas.json', { ofertas: [] }).ofertas.filter((o) => o.status !== 'descartada');
  log('etapa', `Analisando sinais de escala: ${novas.length} ofertas novas + ${biblioteca.length} já na biblioteca`);
  const fila = [...novas.map((o) => ({ tipo: 'nova', o })), ...biblioteca.map((o) => ({ tipo: 'antiga', o }))];
  E.medicoes = {};
  let i = 0;
  const trabalhar = async () => {
    const page = await fonte.pagina();
    while (i < fila.length) {
      const { tipo, o } = fila[i++];
      if (minutos() > cfg.limiteMin) { log('aviso', 'Tempo esgotado: algumas ofertas não foram remedidas nesta mineração'); break; }
      for (const pais of tipo === 'nova' ? [o.pais] : (o.paises || [o.pais]).filter((p) => PAISES[p])) {
        const m = await medirOferta(fonte, page, o.chave, pais, tipo === 'nova' ? Object.values(o.cards) : null);
        E.medicoes[o.chave + '|' + pais] = { ...m, cardsAmostra: (m.cardsAmostra || []).sort((a, b) => b.mult - a.mult).slice(0, 6) };
        if (m.ativos != null) log('escala', `${o.titulo || o.chave} (${pais}): ${m.ativosAprox ? '~' : m.ativosMinimo ? '≥' : ''}${m.ativos} anúncios · ${m.criativosUnicos} criativos únicos · ${m.novos7d} novos em 7 dias → ${nivelEscala(m.ativos)}`);
        await pausa();
      }
      if (i % 20 === 0) log('progresso', `${i}/${fila.length} ofertas medidas`);
    }
  };
  await Promise.all([trabalhar(), trabalhar()]);
}

// ---------- Etapa F: banco de dados + site ----------
async function banco(fonte) {
  const agora = new Date().toISOString();
  const hoje = agora.slice(0, 10);
  const anteriores = lerDados('ofertas.json', { ofertas: [], pendentes: [], quase: [] });
  const bib = new Map(anteriores.ofertas.map((o) => [o.chave, o]));
  const historico = lerDados('historico.json', {});
  const reprovados = lerDados('reprovados.json', {});
  const feedback = lerDados('feedback.json', { descartes: [], monitoradas: [], favoritas: [] });
  const descartadas = new Set(feedback.descartes.map((d) => d.chave));
  const med = E.medicoes || {};
  let atualizadas = 0, novasAprovadas = 0;

  const snapshot = (o, m) => {
    const h = (historico[o.chave] ||= []);
    h.push({ t: agora, ativos: m.ativos, criativos: m.criativosUnicos, novos7d: m.novos7d });
    if (h.length > 400) h.splice(0, h.length - 400);
    // Uma leitura por dia para o gráfico (a última do dia)
    const porDia = {}; for (const x of h) if (x.ativos != null) porDia[x.t.slice(0, 10)] = x.ativos;
    const serie = Object.entries(porDia).sort();
    const ult = serie.slice(-4).map((x) => x[1]);
    const tendencia = ult.length < 2 ? 'sem histórico' : ult[ult.length - 1] > ult[0] * 1.1 ? 'em ascensão' : ult[ult.length - 1] < ult[0] * 0.9 ? 'em redução' : 'estável';
    return { hist: serie.map((x) => x[1]), datas: serie.map((x) => x[0]), tendencia, delta: serie.length >= 2 ? serie[serie.length - 1][1] - serie[serie.length - 2][1] : null };
  };

  // Miniaturas reais dos criativos (os links do Facebook expiram)
  async function baixarThumbs(cards) {
    const out = [];
    for (const c of cards.slice(0, 4)) {
      let img = null;
      if (c.thumb) {
        const f = path.join(THUMBS, `ad_${c.adId}.jpg`);
        if (!fs.existsSync(f)) { try { const r = await fonte.ctx.request.get(c.thumb, { timeout: 15000 }); if (r.ok()) fs.writeFileSync(f, await r.body()); } catch (e) {} }
        if (fs.existsSync(f)) img = `thumbs/ad_${c.adId}.jpg`;
      }
      out.push({ id: c.adId, img, video: c.video, texto: (c.texto || '').slice(0, 280), mult: c.mult, inicio: c.inicio, link: linkBiblioteca.anuncio(c.adId) });
    }
    return out;
  }

  // Novas ofertas (aprovadas e pendentes)
  const pendentes = [];
  for (const o of Object.values(E.ofertas).filter((x) => x.status === 'aprovada' || x.status === 'pendente')) {
    if (descartadas.has(o.chave)) continue;
    const m = med[o.chave + '|' + o.pais] || {};
    const anunc = Object.entries(o.anunciantes).map(([pageId, a]) => ({ pageId, nome: a.nome, link: linkBiblioteca.anunciante(pageId, o.pais) }));
    const cardsTop = (m.cardsAmostra?.length ? m.cardsAmostra : Object.values(o.cards).sort((a, b) => b.mult - a.mult));
    const textoTudo = [o.titulo, o.resumo, ...Object.values(o.cards).map((c) => c.texto)].join(' ');
    const ficha = {
      id: o.id || idOferta(o.chave), chave: o.chave, status: o.status === 'aprovada' ? 'ativa' : 'pendente', motivo: o.motivo,
      produto: (o.titulo || '').split(/\s[|–-]\s/)[0].trim() || hostDe(o.chave), titulo: o.titulo || '', anunciantes: anunc,
      nicho: detectarNicho(textoTudo, E.config.nichos[0]), tipo: o.tipo, funil: o.funil, vsl: !!o.vsl, player: o.player, duracao: o.duracao ?? null,
      paises: [o.pais], idiomaAnuncio: o.idiomaAnuncio, idiomaOferta: o.idiomaOferta,
      preco: o.preco ? { ...o.preco, fonte: o.precoFonte } : null, plataforma: o.plataforma, checkout: o.checkout,
      lp: o.urlFinal || o.lp, print: o.print, resumo: o.resumo, promessa: (o.titulo || '').split(/\s[|–-]\s/)[0],
      marcaPessoal: marcaPessoal(o.titulo, anunc[0]?.nome), sinais: o.sinais,
      ativos: m.ativos ?? null, ativosAprox: !!m.ativosAprox, ativosMinimo: !!m.ativosMinimo, termoMedicao: m.termoMedicao || null,
      criativosUnicos: m.criativosUnicos ?? null, textosDiferentes: m.textosDiferentes ?? null, maisAntigo: m.maisAntigo || null, diasMaisAntigo: m.diasMaisAntigo ?? null,
      novos7d: m.novos7d ?? null, novos30d: m.novos30d ?? null, ativos7d: m.ativos7d ?? null, ativos14d: m.ativos14d ?? null, ativos30d: m.ativos30d ?? null,
      paginasAnunciando: m.paginas?.length ?? anunc.length,
      bibliotecaOferta: m.termoMedicao ? linkBiblioteca.busca(m.termoMedicao, o.pais) : null,
      criativos: await baixarThumbs(cardsTop), descobertaEm: agora, verificadaEm: agora, buscaOrigem: Object.values(o.cards)[0] ? null : null,
    };
    Object.assign(ficha, snapshot(ficha, m));
    if (ficha.status === 'pendente') pendentes.push(ficha);
    else { bib.set(o.chave, ficha); novasAprovadas++; }
  }

  // Reprovadas: memória para não reanalisar todo dia + aba "Quase passaram"
  const quase = [];
  for (const o of Object.values(E.ofertas).filter((x) => x.status === 'reprovada')) {
    reprovados[o.chave] = { motivo: o.motivo, data: hoje };
    const n = Object.values(o.cards).reduce((s, c) => s + c.mult, 0);
    if (!/marca grande|telefonia|loja de e-commerce/.test(o.motivo)) quase.push({ chave: o.chave, titulo: o.titulo || '', motivo: o.motivo, anunciosAmostra: n, pais: o.pais, lp: o.urlFinal || o.lp, vsl: !!o.vsl, anunciante: Object.values(o.anunciantes)[0]?.nome || '', biblioteca: linkBiblioteca.anunciante(Object.keys(o.anunciantes)[0], o.pais) });
  }

  // Ofertas que já estavam na biblioteca: atualiza com a nova medição
  for (const o of bib.values()) {
    if (o.descobertaEm === agora) continue;
    const ms = (o.paises || ['BR']).map((p) => med[o.chave + '|' + p]).filter((m) => m && m.ativos != null);
    if (!ms.length) continue; // não conseguiu medir agora: mantém a última medição (com a data dela)
    const m = ms.sort((a, b) => b.ativos - a.ativos)[0];
    Object.assign(o, {
      ativos: m.ativos, ativosAprox: !!m.ativosAprox, ativosMinimo: !!m.ativosMinimo, criativosUnicos: m.criativosUnicos, textosDiferentes: m.textosDiferentes,
      maisAntigo: m.maisAntigo, diasMaisAntigo: m.diasMaisAntigo, novos7d: m.novos7d, novos30d: m.novos30d, ativos7d: m.ativos7d, ativos14d: m.ativos14d,
      ativos30d: m.ativos30d, paginasAnunciando: m.paginas?.length ?? o.paginasAnunciando, verificadaEm: agora,
    });
    Object.assign(o, snapshot(o, m));
    o.status = m.ativos >= 1 ? 'ativa' : 'pausada';
    atualizadas++;
  }
  for (const [k, o] of bib) if (descartadas.has(k)) bib.delete(k);
  // Regras novas valem também para o que já estava na biblioteca:
  // mesma oferta em domínios diferentes (mesmo checkout) vira UMA; app por assinatura sai.
  const porCheckout = {};
  for (const o of [...bib.values()].sort((a, b) => (b.ativos || 0) - (a.ativos || 0))) {
    if (/^\s*app\b|assinatura (mensal|anual)|plano (mensal|anual)/i.test(o.titulo || '')) {
      quase.push({ chave: o.chave, titulo: o.titulo || '', motivo: 'aplicativo ou software por assinatura', anunciosAmostra: o.ativos || 0, pais: (o.paises || ['BR'])[0], lp: o.lp, vsl: !!o.vsl });
      bib.delete(o.chave); continue;
    }
    if (!o.checkout) continue;
    const k = chaveOferta(o.checkout) + '|' + (o.paises || ['BR'])[0];
    const prim = porCheckout[k];
    if (!prim) { porCheckout[k] = o; continue; }
    prim.dominios = [...new Set([...(prim.dominios || [prim.chave]), o.chave, ...(o.dominios || [])])];
    prim.anunciantes = [...new Map([...(prim.anunciantes || []), ...(o.anunciantes || [])].map((a) => [a.pageId || a.nome || JSON.stringify(a), a])).values()];
    bib.delete(o.chave);
    log('etapa', `${o.chave} é a mesma oferta que ${prim.chave} (mesmo checkout): agrupadas`);
  }

  const concorrencia = lerDados('concorrencia.json', {});
  const ofertas = [...bib.values()].map((o) => { o.concorrencia = concorrencia[o.id] || o.concorrencia || null; o.nivel = nivelEscala(o.ativos); o.scoreInfo = calcularScore(o); return o; })
    .sort((a, b) => b.scoreInfo.score - a.scoreInfo.score);

  const execucao = {
    id: process.env.GITHUB_RUN_ID || String(E.inicio), inicio: new Date(E.inicio).toISOString(), fim: agora, minutos: Math.round(minutos()),
    gatilho: E.config.gatilho, paises: E.config.paises, nichos: E.config.nichos, termos: E.config.termos, modo: E.config.completo ? 'completa' : 'rápida',
    buscas: E.buscasFeitas.length, anunciantes: Object.keys(E.anunciantes).length, novasAprovadas, pendentes: pendentes.length,
    descartadas: Object.values(E.ofertas).filter((o) => o.status === 'reprovada').length, atualizadas, status: 'concluída',
  };
  const execucoes = lerDados('execucoes.json', []);
  execucoes.unshift({ ...execucao, eventos: E.eventos.slice(-600), buscasFeitas: E.buscasFeitas });
  gravarDados('execucoes.json', execucoes.slice(0, 30));
  gravarDados('historico.json', historico);
  gravarDados('reprovados.json', Object.fromEntries(Object.entries(reprovados).filter(([, v]) => (Date.now() - new Date(v.data)) / 864e5 < 30)));
  const saida = { atualizadoEm: agora, ultimaExecucao: execucao, ofertas, descartadas: anteriores.descartadas || [], pendentes: [...pendentes, ...(anteriores.pendentes || []).filter((p) => !bib.has(p.chave) && !pendentes.find((x) => x.chave === p.chave))].slice(0, 150), quase: [...quase, ...(anteriores.quase || []).filter((q) => !bib.has(q.chave) && !descartadas.has(q.chave) && !quase.find((x) => x.chave === q.chave))].sort((a, b) => b.anunciosAmostra - a.anunciosAmostra).slice(0, 200) };
  gravarDados('ofertas.json', saida);
  log('etapa', `Banco atualizado: ${novasAprovadas} ofertas novas aprovadas, ${atualizadas} atualizadas, ${execucao.descartadas} descartadas, ${pendentes.length} pendentes`);
  return saida;
}

// Mineração que falhou: registra o erro real no histórico, sem tocar nas ofertas
function registrarFalha() {
  const execucoes = lerDados('execucoes.json', []);
  const ultimoErro = [...E.eventos].reverse().find((e) => e.tipo === 'erro');
  execucoes.unshift({
    id: process.env.GITHUB_RUN_ID || String(E.inicio), inicio: new Date(E.inicio).toISOString(), fim: new Date().toISOString(), minutos: Math.round(minutos()),
    gatilho: E.config.gatilho, paises: E.config.paises, nichos: E.config.nichos, termos: E.config.termos, modo: E.config.completo ? 'completa' : 'rápida',
    status: 'falhou', erro: ultimoErro?.msg || process.env.ERRO || 'a mineração parou antes de terminar (veja os eventos)', buscas: E.buscasFeitas.length,
    eventos: E.eventos.slice(-600), buscasFeitas: E.buscasFeitas,
  });
  gravarDados('execucoes.json', execucoes.slice(0, 30));
}

// Monta a pasta do site: app + dados (o painel lê os JSON, não há lista fixa no HTML)
export function montarSite() {
  fs.mkdirSync(path.join(SITE, 'data'), { recursive: true });
  // endereço do backend (Cloudflare Worker): só a URL pública, nenhuma credencial
  const backend = ler(path.join(DIR, 'painel', 'backend.json'), {}).url || '';
  fs.writeFileSync(path.join(SITE, 'index.html'), fs.readFileSync(path.join(DIR, 'painel', 'index.html'), 'utf8').replaceAll('__BACKEND__', backend || '__BACKEND__'));
  fs.copyFileSync(path.join(DIR, 'lib', 'score.mjs'), path.join(SITE, 'score.mjs'));
  for (const f of ['ofertas.json', 'execucoes.json', 'historico.json', 'feedback.json', 'concorrencia.json', 'config.json']) {
    const src = path.join(DATA, f);
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(SITE, 'data', f));
  }
  // remove miniaturas que nenhuma oferta usa
  const o = lerDados('ofertas.json', { ofertas: [], pendentes: [] });
  const usadas = new Set([...o.ofertas, ...(o.pendentes || [])].flatMap((x) => [x.print, ...(x.criativos || []).map((c) => c.img)]).filter(Boolean).map((p) => path.basename(p)));
  for (const f of fs.readdirSync(THUMBS)) if (!usadas.has(f)) fs.unlinkSync(path.join(THUMBS, f));
}

// ---------- Execução ----------
const etapas = ETAPA === 'tudo' ? ['descoberta', 'identificacao', 'validacao', 'eliminacao', 'escala', 'banco'] : [ETAPA];
const fonte = ['site', 'falha'].includes(ETAPA) ? null : await abrirFonte({ mostrar: MOSTRAR });
try {
  for (const etapa of etapas) {
    if (etapa === 'descoberta') {
      log('etapa', `Iniciando mineração (${E.config.completo ? 'completa' : 'rápida'}) · países: ${E.config.paises.join(', ')} · nichos: ${E.config.nichos.join(', ')}${E.config.termos.length ? ' · termos: ' + E.config.termos.join(', ') : ''}`);
      const n = await descoberta(fonte);
      if (Object.keys(E.anunciantes).length < 15) {
        log('erro', 'Mineração interrompida: a Biblioteca de Anúncios não devolveu resultados suficientes (limite de acesso). As ofertas anteriores foram preservadas.');
        salvar(); process.exitCode = 1; break;
      }
      log('etapa', `${n} anúncios carregados de ${Object.keys(E.anunciantes).length} anunciantes`);
    }
    if (etapa === 'identificacao') await identificacao(fonte);
    if (etapa === 'validacao') await validacao(fonte);
    if (etapa === 'eliminacao') {
      eliminacao();
      // Mineração profunda: copy das aprovadas vira busca nova (uma rodada extra)
      const aprovadas = Object.values(E.ofertas).filter((o) => o.status === 'aprovada');
      if (aprovadas.length && minutos() < E.config.limiteMin * 0.55) {
        const extras = []; const feitas = new Set(E.buscasFeitas.map((b) => b.pais + b.q));
        for (const o of aprovadas) for (const t of termosDaCopy(o)) if (!feitas.has(o.pais + t)) { extras.push({ q: t, pais: o.pais, lang: o.idiomaOferta }); feitas.add(o.pais + t); }
        const lote = extras.slice(0, E.config.completo ? 16 : 8);
        if (lote.length) {
          log('etapa', `Mineração profunda: ${lote.length} termos novos extraídos da copy das ofertas aprovadas (${lote.map((b) => `"${b.q}"`).join(', ')})`);
          const antes = new Set(Object.keys(E.anunciantes));
          await descoberta(fonte, lote);
          await identificacao(fonte, new Set(Object.keys(E.anunciantes).filter((k) => !antes.has(k))));
          await validacao(fonte);
          eliminacao();
        }
      }
    }
    if (etapa === 'escala') await escala(fonte);
    if (etapa === 'banco') { await banco(fonte); montarSite(); }
    if (etapa === 'site') montarSite();
    if (etapa === 'falha') registrarFalha();
    salvar();
  }
} finally {
  if (fonte) await fonte.fechar();
}
