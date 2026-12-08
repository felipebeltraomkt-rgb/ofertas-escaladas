// TESTES DE ACEITAÇÃO (seção "Testes obrigatórios" do pedido).
// ⚠️ Os textos abaixo são FIXTURES DE TESTE (simulados), identificados como tal. Nunca vão para o painel.
// Rodar: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { classificar } from '../lib/classificar.mjs';
import { extrairPreco } from '../lib/precos.mjs';
import { chaveOferta, metricas, nivelEscala, nivelConcorrencia } from '../lib/oferta.mjs';
import { faixaDuracao, calcularScore } from '../lib/score.mjs';
import { linkBiblioteca } from '../lib/fonte-meta.mjs';
import { aplicarAcao, validarConfig } from '../acao.mjs';
import { deveRodar } from '../scripts/agenda.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TESTE = '[FIXTURE DE TESTE] ';

// ---------- 1 a 6: filtro de infoproduto ----------
test('1. anúncio da Vivo é descartado', () => {
  const r = classificar({ nome: 'Vivo', url: 'https://www.vivo.com.br/para-voce/produtos-e-servicos/planos', texto: TESTE + 'Plano Vivo Controle 25GB por R$ 59,99/mês. Internet, ligações ilimitadas e apps. Assine já o seu plano Vivo. Chip grátis.', links: 120, menu: true });
  assert.equal(r.info, false); assert.match(r.motivo, /marca|telefonia|operadora/i);
});

test('2. loja virtual é descartada', () => {
  const r = classificar({ url: 'https://lojabelezaplus.com.br/products/kit-skincare', html: '<script src="https://cdn.shopify.com/s/files/x.js"></script>', texto: TESTE + 'Kit Skincare Coreano 4 séruns. Adicionar ao carrinho. Frete grátis para todo o Brasil. Calcule o frete. Estoque limitado. Envio em 24h. R$ 97,00 ou 12x de R$ 9,70', links: 60, menu: true });
  assert.equal(r.info, false);
});

test('3. VSL de suplemento é descartada', () => {
  const r = classificar({ url: 'https://saudenatural.site/vsl', html: '<script src="https://scripts.converteai.net/abc/players/123/v4/player.js"></script>', checkoutUrls: 'https://pay.hotmart.com/X123', texto: TESTE + 'Seu vídeo já começou. Assista até o final. A fórmula natural com cápsulas que desincham em 7 dias. Compre 3 frascos e ganhe 2. Tome 2 cápsulas ao dia. Frete grátis. Aprovado pela Anvisa.', links: 5 });
  assert.equal(r.info, false); assert.match(r.motivo, /suplemento|nutra|físico|cápsula/i);
});

test('4. aplicativo por assinatura é descartado', () => {
  const r = classificar({ url: 'https://app-financas.com/assinar', texto: TESTE + 'Baixe o aplicativo na App Store e Google Play. Plano mensal R$ 29,90 por mês, cancele quando quiser. Assinatura anual com desconto. Teste grátis por 7 dias. Software de gestão financeira.', links: 25, checkoutUrls: 'https://checkout.stripe.com/c/pay' });
  assert.equal(r.info, false); assert.match(r.motivo, /aplicativo|assinatura|software|app/i);
});

test('5. infoproduto religioso é identificado', () => {
  const r = classificar({ url: 'https://7-amens-exemplo.vercel.app/', html: '<script src="https://scripts.converteai.net/abc/players/66aa/v4/player.js"></script>', checkoutUrls: 'https://pay.kiwify.com.br/AbC123',
    texto: TESTE + 'Seu vídeo já começou. Clique para ouvir. Os 7 Améns da Madrugada: a oração que abre portas. Assista até o final para liberar seu acesso imediato ao devocional em PDF. Garantia de 7 dias. Por apenas R$ 19,90.', links: 3 });
  assert.equal(r.info, true, r.motivo); assert.equal(r.vsl, true); assert.match(r.funil, /VSL/);
});

test('6. e-book de saúde é identificado', () => {
  const r = classificar({ url: 'https://guiaartrose.com.br/', checkoutUrls: 'https://pay.kiwify.com.br/Zx9', texto: TESTE + 'Guia Prático Adeus Dor no Joelho: e-book em PDF com 21 exercícios para fazer em casa. Acesso imediato após o pagamento, receba no seu e-mail. Material digital com bônus: planilha de acompanhamento. Garantia incondicional de 7 dias. De R$ 97 por apenas R$ 27,00. Compra 100% segura.', links: 8 });
  assert.equal(r.info, true, r.motivo); assert.equal(extrairPreco('De R$ 97 por apenas R$ 27,00').valor, 27);
});

// ---------- 7: VSL de 20 minutos no filtro correto ----------
test('7. VSL de 20+ minutos aparece no filtro de duração correspondente', () => {
  assert.equal(faixaDuracao(22 * 60), '20–30');
  assert.equal(faixaDuracao(20 * 60), '10–20'); // exatamente 20:00 cai em "10–20" (limite superior incluso)
  assert.equal(faixaDuracao(null), 'nd');
  assert.equal(faixaDuracao(75 * 60), '>60');
});

// ---------- 8 e 9: agrupamento ----------
test('8. anúncios duplicados não inflam criativos únicos', () => {
  const dup = Array.from({ length: 6 }, (_, i) => ({ adId: 'a' + i, grupo: 'G1', mult: 1, inicio: '2026-11-01', pageId: 'p', texto: 'mesmo criativo' }));
  const m = metricas([...dup, { adId: 'b', grupo: 'G2', mult: 3, inicio: '2026-12-01', pageId: 'p', texto: 'outro' }], new Date('2026-12-07'));
  assert.equal(m.criativosUnicos, 2);
  assert.equal(m.novos7d, 1);
});

test('9. ofertas diferentes do mesmo anunciante ficam separadas; rastreio não separa', () => {
  assert.equal(chaveOferta('https://site.com/oferta-a?utm_source=fb&fbclid=1'), chaveOferta('https://www.site.com/oferta-a/?utm_campaign=x'));
  assert.notEqual(chaveOferta('https://site.com/oferta-a'), chaveOferta('https://site.com/oferta-b'));
  assert.notEqual(chaveOferta('https://pay.hotmart.com/A111?off=1'), chaveOferta('https://pay.hotmart.com/B222'));
});

// ---------- 10: página inacessível ----------
test('10. página inacessível não é aprovada (fica pendente)', () => {
  const r = classificar({ texto: '', url: 'https://fora-do-ar.com' });
  assert.equal(r.info, false); assert.match(r.motivo, /pendente/);
});

// ---------- 11: falha da fonte não gera resultado falso ----------
test('11. falha da fonte de dados não gera ofertas falsas e preserva as anteriores', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'minerador-teste-'));
  const dados = path.join(tmp, 'data'); fs.mkdirSync(dados);
  const anterior = JSON.stringify({ atualizadoEm: '2026-12-01T00:00:00Z', ofertas: [{ chave: 'teste.com/x', produto: TESTE + 'oferta anterior' }] });
  fs.writeFileSync(path.join(dados, 'ofertas.json'), anterior);
  const env = { ...process.env, FONTE_TESTE: 'vazia', DADOS_DIR: dados, SITE_DIR: path.join(tmp, 'site'), ESTADO_DIR: path.join(tmp, 'estado'), PAISES: 'BR', MAX_BUSCAS: '4' };
  const r = spawnSync(process.execPath, ['minerar.mjs', 'descoberta'], { cwd: RAIZ, env, encoding: 'utf8' });
  assert.notEqual(r.status, 0, 'a mineração deve terminar com erro');
  assert.match(r.stdout, /interrompida/);
  assert.equal(fs.readFileSync(path.join(dados, 'ofertas.json'), 'utf8'), anterior, 'ofertas anteriores intactas');
  const f = spawnSync(process.execPath, ['minerar.mjs', 'falha'], { cwd: RAIZ, env, encoding: 'utf8' });
  assert.equal(f.status, 0, f.stderr);
  const ex = JSON.parse(fs.readFileSync(path.join(dados, 'execucoes.json'), 'utf8'));
  assert.equal(ex[0].status, 'falhou'); assert.match(ex[0].erro, /Biblioteca|resultados|limite/i);
  assert.equal(fs.readFileSync(path.join(dados, 'ofertas.json'), 'utf8'), anterior);
});

// ---------- 12: links ----------
test('12. links gerados são URLs válidas da Biblioteca de Anúncios', () => {
  for (const u of [linkBiblioteca.anunciante('123', 'BR'), linkBiblioteca.busca('oração da madrugada', 'MX'), linkBiblioteca.anuncio('999')]) {
    const x = new URL(u); assert.equal(x.hostname, 'www.facebook.com'); assert.match(x.pathname, /^\/ads\/library/);
  }
  assert.match(linkBiblioteca.busca('oração', 'MX'), /country=MX/);
});

// ---------- 13: persistência ----------
test('13. ações do painel persistem (descartar, monitorar, configurações)', () => {
  const base = { feedback: {}, aprendizado: { hostsBloqueados: [], paginasBloqueadas: [] }, ofertas: { ofertas: [{ chave: 'lojax.com/kit', produto: TESTE + 'kit', anunciantes: [{ pageId: '77' }] }, { chave: 'bom.com/vsl', produto: TESTE + 'ok' }], pendentes: [] } };
  let r = aplicarAcao({ tipo: 'descartar', chave: 'lojax.com/kit', motivo: 'Produto físico' }, base);
  r = aplicarAcao({ tipo: 'monitorar', chave: 'bom.com/vsl' }, JSON.parse(JSON.stringify(r)));
  const salvo = JSON.parse(JSON.stringify(r)); // ida e volta em JSON = o que fica gravado
  assert.equal(salvo.ofertas.ofertas.length, 1);
  assert.equal(salvo.ofertas.descartadas[0].descarteMotivo, 'Produto físico');
  assert.ok(salvo.aprendizado.hostsBloqueados.includes('lojax.com'), 'o motivo ensina o minerador');
  assert.equal(salvo.feedback.monitoradas[0].chave, 'bom.com/vsl');
  assert.deepEqual(validarConfig({ intervaloHoras: 6, modo: 'completa', hack: '<script>' }), { intervaloHoras: 6, modo: 'completa' });
  assert.equal(validarConfig({ intervaloHoras: 5 }).intervaloHoras, undefined);
});

// ---------- 14: internacional ----------
test('14. análise internacional só conclui com buscas reais; sem buscas = "Dados insuficientes"', () => {
  assert.equal(nivelConcorrencia(0, false), 'Dados insuficientes');
  assert.equal(nivelConcorrencia(0, true), 'Nenhuma oferta equivalente encontrada na busca');
  assert.equal(nivelConcorrencia(9, true), 'Alta concorrência');
  const src = fs.readFileSync(path.join(RAIZ, 'concorrencia.mjs'), 'utf8');
  assert.match(src, /fonte\.buscar\(/); assert.match(src, /buscas\.push\(\{ q,/); // registra termo, país e data
});

// ---------- 15: nenhuma credencial no frontend ----------
test('15. nenhuma chave/token no frontend ou no código público', () => {
  const PADROES = /gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|x-access-token:[A-Za-z0-9]|localStorage\.(setItem\(['"]gh|ghChave)/;
  const arquivos = ['painel/index.html', 'lib/score.mjs', 'minerar.mjs', 'acao.mjs', 'concorrencia.mjs', ...fs.readdirSync(path.join(RAIZ, 'lib')).map((f) => 'lib/' + f)];
  if (fs.existsSync(path.join(RAIZ, 'worker'))) for (const f of fs.readdirSync(path.join(RAIZ, 'worker'))) if (/\.(m?js|toml|json)$/.test(f)) arquivos.push('worker/' + f);
  for (const f of arquivos) assert.doesNotMatch(fs.readFileSync(path.join(RAIZ, f), 'utf8'), PADROES, f);
  const html = fs.readFileSync(path.join(RAIZ, 'painel/index.html'), 'utf8');
  assert.doesNotMatch(html, /Authorization|Bearer|api\.github\.com/, 'o painel não fala com a API do GitHub diretamente');
});

// ---------- Extras: preço, escala, score, agenda ----------
test('extra: preço principal ignora âncora, parcela e order bump', () => {
  assert.equal(extrairPreco('De R$ 197,00 por apenas R$ 37,00 ou 12x de R$ 3,83').valor, 37);
  assert.equal(extrairPreco('Adicione também o bônus por R$ 9,90. Hoje: R$ 27').valor, 27);
  assert.equal(extrairPreco('Sem preço aqui'), null);
});
test('extra: níveis de escala do pedido', () => {
  assert.equal(nivelEscala(9), 'Em teste'); assert.equal(nivelEscala(10), 'Tração inicial'); assert.equal(nivelEscala(30), 'Forte sinal de escala');
  assert.equal(nivelEscala(80), 'Escala elevada'); assert.equal(nivelEscala(150), 'Escala muito elevada');
});
test('extra: score não dá pontos a dado inexistente e marca provisório', () => {
  const s = calcularScore({ ativos: null, preco: null });
  assert.equal(s.provisorio, true); assert.ok(s.score < 40);
  assert.equal(s.partes.find((p) => p.chave === 'volume').pontos, 0);
});
test('extra: agenda automática respeita o intervalo (padrão 6 h)', () => {
  const agora = Date.parse('2026-12-07T12:00:00Z');
  assert.equal(deveRodar({ evento: 'schedule', intervaloHoras: 6, ultimaExecucao: '2026-12-07T09:00:00Z', agora }).rodar, false);
  assert.equal(deveRodar({ evento: 'schedule', intervaloHoras: 6, ultimaExecucao: '2026-12-07T05:50:00Z', agora }).rodar, true);
  assert.equal(deveRodar({ evento: 'schedule', intervaloHoras: 0, ultimaExecucao: null, agora }).rodar, false);
  assert.equal(deveRodar({ evento: 'workflow_dispatch', intervaloHoras: 6, ultimaExecucao: '2026-12-07T11:59:00Z', agora }).rodar, true);
});

test('extra: preço de checkout real (fixtures copiadas de checkouts Hotmart/Monetizze/Hub.la)', () => {
  assert.equal(extrairPreco('Os 7 Améns da madrugada 12x de R$ 30,72 Nome 1X de R$ 297,00 2X de R$ 156,32 3X de R$ 105,99').valor, 297);
  assert.equal(extrairPreco('Autor: Equipe 12 x de R$ 18,64 * Ou R$ 189,00 à vista Preço promocional').valor, 189);
});
test('extra: quiz "Etapa 1 de 14" com checkout é funil de quiz; tela anti-robô não reprova', () => {
  const q = classificar({ url: 'https://salmos-exemplo.online', checkoutUrls: 'https://checkout.payt.com.br/abc', texto: TESTE + 'ETAPA 1 DE 14 7 SALMOS PARA O AMOR Há quanto tempo ele foi embora? Menos de uma semana. Algumas semanas.', links: 0 });
  assert.equal(q.info, true, q.motivo); assert.equal(q.funil, 'Quiz + checkout');
  const v = classificar({ url: 'https://vsl-exemplo.com', html: '<script src="https://scripts.converteai.net/a/players/b/v4/player.js"></script>', checkoutUrls: 'https://pay.hub.la/X', menu: true, links: 6, texto: TESTE + 'LÍDERES QUEREM DERRUBAR ESTE VÍDEO. ASSISTA AGORA. Política de Privacidade Termos de Uso Sobre nós Contato' });
  assert.equal(v.vsl, true); assert.equal(v.info, true, v.motivo);
});

test('Rodízio de buscas: minerações seguidas exploram termos novos e priorizam nichos religiosos', async () => {
  const { gerarBuscas, NICHOS_PRIORITARIOS } = await import('../lib/nichos.mjs');
  const r0 = gerarBuscas({ rodada: 0 }).map((b) => b.q), r1 = gerarBuscas({ rodada: 1 }).map((b) => b.q);
  const repetidas = r1.filter((q) => r0.includes(q)).length;
  assert.ok(repetidas < r1.length / 3, `rodadas seguidas repetem ${repetidas} de ${r1.length} buscas`);
  assert.ok(r0.length <= 36, 'cabe no limite de buscas da mineração rápida');
  assert.ok(NICHOS_PRIORITARIOS.has('Catolicismo') && r0.slice(0, 12).some((q) => /terço|novena|nossa senhora/.test(q)), 'catolicismo entre as primeiras buscas');
});
