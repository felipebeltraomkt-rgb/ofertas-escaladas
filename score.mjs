// Opportunity Score (0–100): heurística de inteligência de mercado, NÃO probabilidade de lucro.
// Usado pelo minerador e pelo painel (os pesos podem ser ajustados nas Configurações do painel).
// Nunca dá pontos por dado que não existe: se faltar dado essencial, o score fica "provisório".

export const PESOS_PADRAO = { volume: 25, longevidade: 20, crescimento: 20, diversidade: 10, funil: 10, modelagem: 10, internacional: 5 };

export function calcularScore(o, pesos = PESOS_PADRAO) {
  const p = { ...PESOS_PADRAO, ...pesos };
  const partes = [];
  const faltando = [];
  const add = (chave, nome, fracao, motivo) => partes.push({ chave, nome, pontos: Math.round(fracao * p[chave] * 10) / 10, max: p[chave], motivo });

  // 1. Volume de anúncios ativos DA OFERTA
  const n = o.ativos;
  if (n == null) { faltando.push('anúncios ativos'); add('volume', 'Volume de anúncios', 0, 'quantidade de anúncios da oferta não medida'); }
  else add('volume', 'Volume de anúncios', n >= 150 ? 1 : n >= 80 ? 0.85 : n >= 30 ? 0.65 : n >= 10 ? 0.4 : n >= 5 ? 0.2 : 0.05,
    `${o.ativosAprox ? '~' : ''}${n} anúncios ativos da oferta${o.ativosMinimo ? ' (mínimo observado)' : ''}`);

  // 2. Longevidade: criativos ativos há mais de 7/14/30 dias
  if (o.diasMaisAntigo == null) { faltando.push('datas dos anúncios'); add('longevidade', 'Longevidade', 0, 'datas de início não disponíveis'); }
  else {
    const f = (o.ativos30d >= 3 ? 0.5 : o.ativos30d >= 1 ? 0.35 : 0) + (o.ativos14d >= 3 ? 0.25 : o.ativos14d >= 1 ? 0.15 : 0) + (o.ativos7d >= 3 ? 0.25 : o.ativos7d >= 1 ? 0.15 : 0);
    add('longevidade', 'Longevidade', Math.min(1, f), `anúncio ativo mais antigo: ${o.diasMaisAntigo} dias · ${o.ativos30d || 0} criativos com +30 dias, ${o.ativos14d || 0} com +14, ${o.ativos7d || 0} com +7`);
  }

  // 3. Crescimento: novos anúncios + evolução no histórico
  const hist = (o.hist || []).filter((x) => x != null);
  let fc = 0; const mc = [];
  if (o.novos7d != null) { fc += o.novos7d >= 5 ? 0.5 : o.novos7d >= 2 ? 0.3 : o.novos7d >= 1 ? 0.15 : 0; mc.push(`${o.novos7d} criativos novos em 7 dias`); }
  if (hist.length >= 2) {
    const v = (hist[hist.length - 1] - hist[0]) / Math.max(1, hist[0]);
    fc += v >= 0.5 ? 0.5 : v >= 0.15 ? 0.35 : v > 0 ? 0.2 : 0;
    mc.push(`${hist[0]} → ${hist[hist.length - 1]} anúncios no histórico`);
  } else { faltando.push('histórico (≥2 coletas)'); mc.push('sem histórico suficiente ainda'); }
  add('crescimento', 'Crescimento', Math.min(1, fc), mc.join(' · '));

  // 4. Diversidade de criativos únicos (duplicatas não contam)
  const u = o.criativosUnicos;
  if (u == null) { faltando.push('criativos únicos'); add('diversidade', 'Diversidade de criativos', 0, 'não medido'); }
  else add('diversidade', 'Diversidade de criativos', u >= 20 ? 1 : u >= 10 ? 0.7 : u >= 5 ? 0.45 : u >= 2 ? 0.2 : 0.05, `${u} criativos únicos (sem contar duplicações)`);

  // 5. Validação comercial do funil
  const fv = (o.checkout ? 0.4 : 0) + (o.preco ? 0.3 : 0) + (o.vsl ? 0.3 : /Carta|direta/.test(o.funil || '') ? 0.2 : 0);
  if (!o.preco) faltando.push('preço');
  add('funil', 'Funil comercial', Math.min(1, fv), [o.funil || 'funil não identificado', o.checkout ? 'checkout identificado' : 'sem checkout identificado', o.preco ? 'preço confirmado' : 'preço não identificado'].join(' · '));

  // 6. Potencial de modelagem sem depender de marca pessoal
  add('modelagem', 'Modelagem sem marca pessoal', o.marcaPessoal ? 0.3 : 1, o.marcaPessoal ? 'oferta depende de marca pessoal (nome de pessoa em destaque)' : 'oferta não depende de uma pessoa conhecida');

  // 7. Oportunidade de internacionalização
  const paises = (o.paises || []).length;
  const conc = o.concorrencia?.resumo;
  let fi = paises <= 1 ? 0.6 : 0.3;
  if (conc === 'Nenhuma oferta equivalente encontrada na busca' || conc === 'Baixa concorrência observada') fi = 1;
  else if (conc === 'Alta concorrência') fi = 0.1;
  add('internacional', 'Internacionalização', fi, conc ? `concorrência fora: ${conc}` : `observada em ${paises || 1} país(es) · concorrência internacional ainda não investigada`);

  const total = Math.round(partes.reduce((s, x) => s + x.pontos, 0));
  const maximo = Object.values(p).reduce((a, b) => a + b, 0);
  const score = Math.round((total / maximo) * 100);
  const faixa = score >= 90 ? 'Prioridade máxima' : score >= 75 ? 'Oportunidade forte' : score >= 60 ? 'Promissora' : score >= 40 ? 'Monitoramento' : 'Baixa prioridade';
  return { score, faixa, provisorio: faltando.length > 0, faltando, partes };
}

// Faixas de duração da VSL usadas no filtro do painel (segundos)
export const FAIXAS_DURACAO = { '≤5': [0, 300], '5–10': [300, 600], '10–20': [600, 1200], '20–30': [1200, 1800], '30–60': [1800, 3600], '>60': [3600, 1e9] };
export function faixaDuracao(seg) {
  if (!seg) return 'nd';
  return Object.keys(FAIXAS_DURACAO).find((k) => seg > FAIXAS_DURACAO[k][0] && seg <= FAIXAS_DURACAO[k][1]) || 'nd';
}
