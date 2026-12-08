// Classificador de ofertas: decide se a página de destino é um INFOPRODUTO de resposta direta
// (VSL, carta de vendas, quiz, checkout) ou algo que deve ser eliminado.
//
// Regras determinísticas (sem custo de IA), calibradas com ofertas reais validadas:
//   "Os 7 Améns da Madrugada", "Frequência dos Milagres", "Aprenda a interpretar a Bíblia" (VSLs),
//   "Kit Completo de Inglês Visual" (carta de vendas), e com 93 páginas reais da 1ª mineração.
// Toda decisão volta com o MOTIVO por escrito. Exclusões são eliminatórias, não importa quantos anúncios.

const palavra = (termos) => new RegExp('(?<![\\p{L}\\p{N}])(?:' + termos + ')(?![\\p{L}])', 'iu');
const contar = (lista, t) => lista.filter((re) => re.test(t)).length;

// ---------- Checkouts e players ----------
export const CHECKOUTS = /pay\.hotmart|go\.hotmart|hotmart\.com\/(product|pt-br)|pay\.kiwify|kiwify\.(app|com\.br\/)|sun\.eduzz|chk\.eduzz|eduzz\.com|pay\.cakto|cakto\.com|perfectpay|monetizze|lastlink|ggcheckout|braip|ticto|greenn|pepper\.com|payt\.com|hub\.la|pay\.hub|kirvano|zouti|disrupty|payup|clickbank|hop\.clickbank|buygoods|digistore24|checkout\.stripe|buy\.stripe|gumroad|payhip|systeme\.io|thrivecart|samcart|kajabi|teachable|sendowl|lemonsqueezy|stan\.store/i;
export const PLATAFORMAS = [
  ['Hotmart', /hotmart/i], ['Kiwify', /kiwify/i], ['Eduzz', /eduzz/i], ['Cakto', /cakto/i], ['Perfect Pay', /perfectpay/i],
  ['Monetizze', /monetizze/i], ['Lastlink', /lastlink/i], ['GG Checkout', /ggcheckout/i], ['Braip', /braip/i], ['Ticto', /ticto/i],
  ['Pepper', /pepper\.com/i], ['Greenn', /greenn/i], ['PayT', /payt\.com/i], ['Hubla', /hub\.la|pay\.hub/i], ['Kirvano', /kirvano/i],
  ['ClickBank', /clickbank/i], ['Digistore24', /digistore24/i], ['BuyGoods', /buygoods/i], ['Stripe', /stripe\.com/i], ['Gumroad', /gumroad/i],
  ['Payhip', /payhip/i], ['Systeme.io', /systeme\.io/i], ['ThriveCart', /thrivecart/i], ['SamCart', /samcart/i], ['Kajabi', /kajabi/i], ['Stan', /stan\.store/i],
];
export const PLAYERS = [
  ['VTurb', /vturb|converteai|smartplayer/i], ['Panda Video', /pandavideo/i], ['YouTube', /youtube\.com\/embed|youtube-nocookie/i],
  ['Vimeo', /player\.vimeo/i], ['Wistia', /wistia/i], ['Vidalytics', /vidalytics/i], ['Hotmart Player', /player\.hotmart|hotmart\.com\/embed/i],
  ['ScaleUp', /scaleup/i], ['Bunny', /mediadelivery\.net|b-cdn\.net/i], ['Vooplayer', /vooplayer/i], ['Spotlightr', /spotlightr/i],
];
// Frases de VSL (pt / es / en)
const RE_VSL_TEXTO = /seu v[íi]deo j[áa] come[çc]ou|clique para (ouvir|assistir|ativar o som)|assista (ao|o|a esse|a este|este|esse|agora|at[ée] o final)|(este|esse) v[íi]deo (sai|ser[áa] (retirado|removido|derrubado))|sai do ar|querem derrubar|tu video ya comenz[óo]|haz clic para (escuchar|ver)|mira (el|este) video|este video (ser[áa] eliminado|sale del aire)|your video (has )?already started|click (here )?to (unmute|listen|watch)|watch (this|the) (video|presentation)|this video (will be|may be) (taken down|removed)/i;
// Vídeo institucional/promocional (não é VSL)
const RE_INSTITUCIONAL = /conhe[çc]a (a|nossa) (empresa|hist[óo]ria)|nossa miss[ãa]o|v[íi]deo institucional|trabalhe conosco|nuestra empresa|our mission/i;

// ---------- Sinais ----------
const DIGITAL = [
  'pdf', 'e-?books?', 'acesso imediato', 'acesso vital[ií]cio', '[áa]rea de membros', 'receb[ae] (o )?(seu )?acesso', 'receba .{0,30}(e-?mail|whats ?app)',
  'download', 'material digital', 'produto digital', 'conte[úu]do digital', '100% digital', 'videoaulas?|v[íi]deo-?aulas?', 'apostila', 'planner',
  'b[ôo]nus', 'mapas? mentais?', 'm[ée]todo', 'protocolo', 'guias?', 'desafio', 'ritual', 'ora[çc](ão|ões)', 'aulas?', 'segredo', 'devocional',
  'acceso inmediato', 'descarga', 'gu[íi]a', 'libro digital', 'pago [úu]nico', 'm[óo]dulos', 'instant access', 'digital (guide|download|product)',
  'one-time payment', 'download now', 'step-by-step', 'lifetime access', 'workbook', 'printable', 'templates?', 'planilhas?', 'masterclass',
].map(palavra);
const FISICO = [
  'frete', 'entrega em', 'enviamos', 'rastreio|rastreamento', 'correios', 'transportadora', 'estoque', 'unidades? (restantes|dispon[íi]veis)',
  'receba em casa', 'prazo de entrega', 'pague na entrega', 'pagamento na entrega', 'escolha o tamanho|tabela de medidas', 'voltagem|bivolt',
  'frascos?', 'c[áa]psulas', 'gotas', '\\d+ ?ml', 'adicionar ao carrinho|carrinho', 'garantia de f[áa]brica', 'pingente|colar|banhad[oa]',
  's[ée]runs?', 'kit com \\d+', 'anvisa', 'suplementos?', 'f[óo]rmula', 'ingredientes?', 'cep', 'endere[çc]o de entrega', 'calcule o frete',
  'pel[úu]cia', 'brinquedo', '\\d+ ?cm', 'tecido', 'algod[ãa]o', 'env[íi]o gratis', 'free shipping', 'shipping', 'add to cart', 'bottles?', 'capsules?',
].map(palavra);
const RE_AFIRMA_DIGITAL = /n[ãa]o (é|h[áa]|ser[áa]) (enviado )?(nenhum )?(produto|material|item)? ?f[íi]sico|nada (ser[áa]|é) enviado|produto (100% )?digital|entrega (imediata )?(digital|por e-?mail|no (seu )?e-?mail|via e-?mail|no whats)|producto digital|digital product|no physical product/iu;

// Categorias eliminatórias (cada uma com o motivo que aparece no painel)
const EXCLUSOES = [
  ['nutra / suplemento / cosmético', palavra('suplementos?|c[áa]psulas|encapsulad[oa]s?|cosm[ée]tic[oa]s?|s[ée]runs?|creme anti|anvisa|f[óo]rmula natural|supplements?|capsules')],
  ['aplicativo ou software por assinatura', palavra('baixe o app|baixar o app|assinar (o )?app|assine (o )?app|teste gr[áa]tis|per[íi]odo de teste|plano (mensal|anual)|planos a partir|assinatura mensal|por m[êe]s|/m[êe]s|cancele quando quiser|software|saas|free trial|per month|/month|monthly plan')],
  ['consultoria / serviço', palavra('consultoria|agende (uma|sua) (reuni[ãa]o|conversa)|fale com (um|nosso) especialista|solicite (um )?or[çc]amento|or[çc]amento gr[áa]tis|prestamos servi[çc]os')],
  ['clínica / estabelecimento', palavra('agende (sua|uma) (consulta|avalia[çc][ãa]o)|cl[íi]nica|consult[óo]rio|endere[çc]o:|hor[áa]rio de funcionamento|venha nos visitar')],
  ['imóveis / veículos', palavra('im[óo]ve(l|is)|apartamentos?|lan[çc]amento imobili[áa]rio|financiamento de ve[íi]culo|seminovos?|concession[áa]ria|test drive')],
  ['apostas / cassino', palavra('apostas?|cassino|casino|bet(ting)?|odds|roleta|slots?|bônus de dep[óo]sito')],
  ['banco / seguro / financeira', palavra('conta digital|cart[ãa]o de cr[ée]dito|empr[ée]stimo|cons[óo]rcio|seguro (de vida|auto)|seguradora|investimentos? (cdb|tesouro)|abra sua conta|corretora de valores')],
  ['evento presencial', palavra('evento presencial|ingressos?|local do evento|presencialmente|tickets? (dispon[íi]veis|esgotados)')],
  ['mentoria high ticket', palavra('aplica[çc][ãa]o para (a )?mentoria|preencha (a|sua) aplica[çc][ãa]o|vagas limitadas para (a )?mentoria|sess[ãa]o estrat[ée]gica|call de diagn[óo]stico')],
];
const ESCOLA = [
  'nossos cursos|todos os cursos|cat[áa]logo de cursos', 'matr[íi]cula|matricule-se', 'carga hor[áa]ria', 'certificado (reconhecido|v[áa]lido|pelo mec)|mec',
  'p[óo]s-gradua[çc][ãa]o|gradua[çc][ãa]o|faculdade|universidade', 'turmas?( abertas)?', 'ead', 'instituto', 'escola de', 'profissionalizante',
  'especializa[çc][ãa]o', 'quem somos', 'blog',
].map(palavra);

export const MARCAS = new RegExp([
  'amazon\\.', 'mercadolivre', 'magazineluiza', 'magalu', 'shopee', 'aliexpress', 'shein', 'temu\\.', 'americanas', 'casasbahia', 'pontofrio',
  'carrefour', 'paodeacucar', 'p[ãa]o de a[çc][úu]car', 'assai', 'atacad', 'bemol', 'lojastorra', 'renner', 'riachuelo', 'netshoes', 'centauro',
  'vivo\\.com', '\\bvivo\\b', 'tim\\.com', '\\btim brasil', '\\btim\\b', 'claro\\.com', '\\bclaro\\b', '\\boi\\b', 'telcel', 'movistar', 'telmex',
  'at&t|verizon|t-mobile', 'nubank', 'itau\\.com', 'ita[úu]\\b', 'bradesco', 'santander', 'caixa\\.gov', 'c6bank', 'picpay', 'mercadopago',
  'infinitepay', 'pagbank', 'btg', 'ifood', 'uber\\.com', 'didiglobal', 'rappi', 'globo', 'torcedorpremiado', 'flamengo', 'corinthians',
  'palmeiras', 'natura\\.', 'boticario', 'sephora', '\\bolx\\b', 'webmotors', 'mobiauto', 'jeep', '\\bfiat\\b', 'honda', 'toyota', 'volkswagen',
  'chevrolet', 'samsung', 'apple\\.com', 'motorola', 'xiaomi', 'unimed', 'hapvida', 'audible', 'netflix', 'spotify', 'disney', 'globoplay',
  '\\bkfc\\b', 'mcdonald', 'burger king', 'coca-cola', 'ambev', 'heineken', 'unicesumar', 'unip\\.', 'estacio', 'anhanguera', 'cruzeirodosul',
  '\\bfaap\\b', 'leiturinha', 'sams?club', 'loft\\.com', 'sanar', 'walmart', 'target\\.com', 'ebay', 'etsy\\.com',
].join('|'), 'i');
const RE_LOJA = /nuvemshop|lojavirtualnuvem|myshopify|shopify|yampi|tray\.com|loja integrada|vtex|wbuy|cartpanda|woocommerce\/|wc-ajax/i;

/**
 * Classifica a página de destino de uma oferta.
 * @returns {{info:boolean, motivo:string, funil:string|null, vsl:boolean, player:string|null, tipo:string, sinais:object}}
 */
export function classificar({ texto = '', anuncios = '', url = '', nome = '', html = '', links = 0, menu = false, checkoutUrls = '' }) {
  const tudo = (texto + ' \n ' + anuncios).slice(0, 60000);
  const player = PLAYERS.find(([, re]) => re.test(html));
  const fraseVsl = RE_VSL_TEXTO.test(texto);
  const checkout = CHECKOUTS.test(url + ' ' + checkoutUrls + ' ' + html.slice(0, 400000));
  const lpEhCheckout = CHECKOUTS.test(url);
  const digital = contar(DIGITAL, tudo);
  const fisico = contar(FISICO, tudo);
  const escola = contar(ESCOLA, texto.slice(0, 30000));
  const afirmaDigital = RE_AFIRMA_DIGITAL.test(tudo);
  const curta = texto.length < 5000;
  // Vídeo só conta como VSL se tiver função comercial: frase de VSL, ou player + checkout, e não for institucional
  const vsl = fraseVsl || (!!player && (checkout || curta) && !RE_INSTITUCIONAL.test(texto.slice(0, 5000)));
  const sinais = { digital, fisico, escola, checkout, links, menu, caracteres: texto.length };
  const r = (info, motivo, funil = null) => ({ info, motivo, funil, vsl, player: player ? player[0] : (vsl ? 'Vídeo' : null), tipo: tipoProduto(tudo), sinais });

  if (!texto.trim() && !html) return r(false, 'página inacessível (pendente)');
  if (MARCAS.test(url + ' ' + nome)) return r(false, 'marca grande / varejo / telefonia / banco');
  if (RE_LOJA.test(url + ' ' + html.slice(0, 200000)) && !afirmaDigital && !(checkout && fisico === 0)) return r(false, 'loja de e-commerce');
  for (const [motivo, re] of EXCLUSOES) if (re.test(tudo) && !(motivo.startsWith('aplicativo') && afirmaDigital && checkout)) {
    // "por mês" em parcelamento não é assinatura
    if (motivo.startsWith('aplicativo') && /\d+ ?x de/i.test(texto) && !/plano|assinatura|subscription|trial/i.test(tudo)) continue;
    return r(false, motivo);
  }
  if (fisico >= 2 && fisico >= digital && !afirmaDigital) return r(false, 'produto físico');
  if (escola >= 2 || (menu && links > 30)) return r(false, 'escola / instituição / catálogo de cursos');

  const quiz = /inlead|quizfunnel|\/quiz|(pergunta|etapa|passo) \d+ de \d+|paso \d+ de \d+|(step|question) \d+ of \d+|responda \d+ perguntas|responda (as|às) perguntas|fa[çc]a o (teste|quiz)|responde las preguntas|take the quiz/i.test(url + ' ' + texto.slice(0, 3000));
  const advertorial = !vsl && texto.length > 3000 && /publicidade|advertorial|mat[ée]ria|reportagem|por (dr|dra)\.|publicado em|patrocinado/i.test(texto.slice(0, 2000));

  if (quiz && fisico === 0) return r(true, 'quiz de resposta direta', vsl ? 'Quiz + VSL' : 'Quiz + checkout');
  if (vsl && curta && links <= 20 && fisico <= 1) return r(true, 'VSL de resposta direta', advertorial ? 'Advertorial + VSL' : 'VSL');
  if (lpEhCheckout && fisico === 0) return r(true, 'checkout direto de infoproduto', 'Página de vendas direta');
  if (advertorial && checkout && fisico === 0) return r(true, 'advertorial com oferta digital', 'Advertorial');
  if (links <= 40 && checkout && digital >= 2 && fisico <= 1) {
    const aula = /aula (gratuita|ao vivo|exclusiva)|masterclass|miniaula|webinar|clase gratuita|free (class|training)/i.test(texto.slice(0, 4000));
    return r(true, 'carta de vendas com checkout de infoproduto', aula ? 'Miniaula / masterclass' : vsl ? 'VSL' : 'Carta de vendas');
  }
  if (vsl && links <= 20 && fisico === 0 && checkout) return r(true, 'VSL com checkout', 'VSL');
  if (!checkout && digital >= 3 && fisico === 0) return r(false, 'parece infoproduto mas checkout não identificado (pendente)');
  return r(false, vsl ? 'vídeo sem sinais de oferta digital' : 'não é oferta de infoproduto');
}

export function tipoProduto(t) {
  const tipos = [
    ['Devocional / religioso', /devocional|ora[çc](ão|ões)|b[íi]blia|salmos?|novena|ter[çc]o|ros[áa]rio|jejum de daniel|am[ée]m|oraci[óo]n|prayer|bible/i],
    ['Desafio', /desafio (de )?\d+|\d+ dias de desafio|reto de \d+|\d+-day challenge/i],
    ['Mapa mental / visual', /mapas? (mentais?|visua(l|is))|mapa f[áa]cil|cards? ilustrados|flashcards?/i],
    ['Planilha / template', /planilhas?|templates?|modelos edit[áa]veis|spreadsheet/i],
    ['Apostila / material de estudo', /apostila|resumos?|quest[õo]es comentadas|material de estudo/i],
    ['Curso online', /videoaulas?|v[íi]deo-?aulas?|m[óo]dulos?|curso (online|completo)|aulas gravadas|treinamento|online course/i],
    ['E-book / livro digital', /e-?books?|livro digital|libro digital|pdf/i],
    ['Guia digital', /guias?|gu[íi]a|guide/i],
    ['Método / programa', /m[ée]todo|protocolo|programa|sistema|method|program/i],
  ];
  const t2 = t.slice(0, 20000);
  return (tipos.find(([, re]) => re.test(t2)) || ['Infoproduto'])[0];
}

// Marca pessoal forte: nome de pessoa no título da página ou "com <Nome>" / "Dr(a). Nome"
export function marcaPessoal(titulo = '', nome = '') {
  // Só o título da página conta: o nome da página anunciante costuma ser de uma pessoa qualquer (perfis usados para anunciar)
  const t = titulo;
  return /\|\s*(padre|pastor|pr\.|dr\.?|dra\.?|prof\.?|professora?|chef|coach)?\s*[A-ZÁÉÍÓÚÂÊÔÃÕ][a-záéíóúâêôãõç]+ [A-ZÁÉÍÓÚÂÊÔÃÕ][a-záéíóúâêôãõç]+/.test(t)
    || /(padre|pastor|dr\.|dra\.|prof\.|professora) [A-ZÁÉÍÓÚ]/.test(t);
}

// Idioma por palavras frequentes
export function idioma(t = '') {
  const s = ' ' + t.toLowerCase().slice(0, 4000) + ' ';
  const conta = (ws) => ws.reduce((n, w) => n + (s.split(` ${w} `).length - 1), 0);
  const pts = {
    pt: conta(['não', 'você', 'para', 'com', 'uma', 'seu', 'sua', 'mais', 'isso', 'como', 'agora', 'aqui']),
    es: conta(['no', 'usted', 'para', 'con', 'una', 'tu', 'más', 'esto', 'cómo', 'ahora', 'aquí', 'el', 'los', 'las', 'y']),
    en: conta(['the', 'you', 'your', 'and', 'with', 'this', 'now', 'here', 'get', 'for', 'is', 'to']),
    fr: conta(['le', 'la', 'les', 'vous', 'votre', 'avec', 'pour', 'est', 'et', 'des']),
    de: conta(['der', 'die', 'das', 'und', 'sie', 'ihr', 'mit', 'für', 'ist', 'nicht']),
    it: conta(['il', 'che', 'per', 'con', 'una', 'tuo', 'sono', 'questo', 'ora', 'gli']),
  };
  const [lang, n] = Object.entries(pts).sort((a, b) => b[1] - a[1])[0];
  return n >= 2 ? lang : null;
}
