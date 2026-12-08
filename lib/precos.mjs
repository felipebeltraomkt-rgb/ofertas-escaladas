// Extrai o PREÇO REAL da oferta principal de um texto de página de vendas ou checkout.
// Ignora: preço ancorado ("de R$ 197"), parcelas ("12x de R$ 4,90"), order bump/upsell ("adicione", "leve também").
// Se não tiver certeza, devolve null (o painel mostra "Preço não identificado"). Nunca inventa.

const MOEDAS = [
  ['BRL', /R\$\s?/], ['USD', /US\$\s?|USD\s?|(?<![A-Za-z])\$(?=\s?\d)/], ['EUR', /€\s?|EUR\s?/], ['GBP', /£\s?/], ['MXN', /MX\$\s?|MXN\s?/],
  ['ARS', /ARS\s?/], ['COP', /COP\s?/], ['CLP', /CLP\s?/], ['PEN', /S\/\s?/],
];
const NUM = '(\\d{1,3}(?:[.,]\\d{3})*(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';

function paraNumero(s, moeda) {
  // "1.234,56" (pt/es) ou "1,234.56" (en)
  if (/,\d{1,2}$/.test(s)) return +s.replace(/\./g, '').replace(',', '.');
  if (/\.\d{1,2}$/.test(s)) return +s.replace(/,/g, '');
  return +s.replace(/[.,]/g, '');
}

export function extrairPreco(texto = '') {
  const t = texto.replace(/\s+/g, ' ').slice(0, 50000);
  const achados = [];
  for (const [moeda, re] of MOEDAS) {
    const rx = new RegExp(`(?:${re.source})${NUM}`, 'gi');
    for (const m of t.matchAll(rx)) {
      const fim = m.index + m[0].length;
      const antes = t.slice(Math.max(0, m.index - 45), m.index).toLowerCase().replace(/(us|mx|usd|eur|ars|cop|clp)\s*$/, '');
      const depois = t.slice(fim, fim + 25).toLowerCase(), valor = paraNumero(m[1], moeda);
      if (!(valor > 0) || valor > 20000) continue;
      let peso = 1;
      if (/(^|[^\d])1 ?x( de)?\s*$/.test(antes)) { achados.push({ moeda, valor, peso: 4 }); continue; } // "1x de R$ X" = preço cheio à vista
      if (/\d+ ?x( de)?\s*$|parcelas? de\s*$|ou \d+ ?x\s*$|cuotas? de\s*$|installments? of\s*$/.test(antes)) continue; // parcela
      if (/(^|\s)de\s*$|antes\s*$|era\s*$|valor real\s*$|valor total\s*$|was\s*$|regular price\s*$|normalmente\s*$|deber[íi]a costar\s*$/.test(antes) || /^\s*por(\s|$)/.test(depois)) peso = -5; // ancoragem "de R$ X por"
      if (/por apenas\s*$|por\s*$|apenas\s*$|somente\s*$|s[óo]\s*$|hoje:?\s*$|pre[çc]o (especial|promocional|final)?:?\s*$|total:?\s*$|valor:?\s*$|por solo\s*$|solo\s*$|only\s*$|today\s*$|just\s*$|now\s*$/.test(antes)) peso = 5;
      if (/[àa] vista|pagamento [úu]nico|pago [úu]nico|one-time/.test(depois)) peso += 3;
      if (/adicion|leve tamb[ée]m|order bump|upsell|aproveite e|sim, eu quero adicionar|agrega|add to (my )?order/.test(antes.split(/[.!?]|r\$|\$|€/).pop())) peso = -5; // só na mesma frase
      achados.push({ moeda, valor, peso });
    }
  }
  if (!achados.length) return null;
  // Preferência: maior peso; em empate, o valor que mais se repete
  const freq = {};
  for (const a of achados) freq[a.moeda + a.valor] = (freq[a.moeda + a.valor] || 0) + 1;
  const bons = achados.filter((a) => a.peso > 0).sort((a, b) => b.peso - a.peso || freq[b.moeda + b.valor] - freq[a.moeda + a.valor] || a.valor - b.valor);
  if (bons.length) return { valor: bons[0].valor, moeda: bons[0].moeda, confianca: bons[0].peso >= 5 ? 'alta' : 'média' };
  return null;
}

// Faixas low ticket iniciais por região (configuráveis no painel)
export const FAIXAS = {
  BR: { moeda: 'BRL', min: 5, max: 147 },
  LATAM: { moeda: 'USD', min: 3, max: 29.9 },
  US: { moeda: 'USD', min: 7, max: 49.9 },
  EU: { moeda: 'EUR', min: 5, max: 49.9 },
};
