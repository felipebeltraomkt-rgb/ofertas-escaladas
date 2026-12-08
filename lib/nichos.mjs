// Catálogo de países, sementes de descoberta e nichos/subnichos (pt / es / en).
// As sementes são só o ponto de partida: a "mineração profunda" extrai novos termos da copy das ofertas aprovadas.

export const PAISES = {
  BR: { nome: 'Brasil', idiomas: ['pt'], regiao: 'BR' },
  MX: { nome: 'México', idiomas: ['es'], regiao: 'LATAM' }, AR: { nome: 'Argentina', idiomas: ['es'], regiao: 'LATAM' },
  CO: { nome: 'Colômbia', idiomas: ['es'], regiao: 'LATAM' }, CL: { nome: 'Chile', idiomas: ['es'], regiao: 'LATAM' },
  PE: { nome: 'Peru', idiomas: ['es'], regiao: 'LATAM' }, EC: { nome: 'Equador', idiomas: ['es'], regiao: 'LATAM' },
  BO: { nome: 'Bolívia', idiomas: ['es'], regiao: 'LATAM' }, UY: { nome: 'Uruguai', idiomas: ['es'], regiao: 'LATAM' },
  PY: { nome: 'Paraguai', idiomas: ['es'], regiao: 'LATAM' }, GT: { nome: 'Guatemala', idiomas: ['es'], regiao: 'LATAM' },
  DO: { nome: 'Rep. Dominicana', idiomas: ['es'], regiao: 'LATAM' }, CR: { nome: 'Costa Rica', idiomas: ['es'], regiao: 'LATAM' },
  US: { nome: 'Estados Unidos', idiomas: ['en', 'es'], regiao: 'US' }, CA: { nome: 'Canadá', idiomas: ['en'], regiao: 'US' },
  GB: { nome: 'Reino Unido', idiomas: ['en'], regiao: 'EU' }, AU: { nome: 'Austrália', idiomas: ['en'], regiao: 'US' },
  ES: { nome: 'Espanha', idiomas: ['es'], regiao: 'EU' }, PT: { nome: 'Portugal', idiomas: ['pt'], regiao: 'EU' },
  FR: { nome: 'França', idiomas: ['fr'], regiao: 'EU' }, DE: { nome: 'Alemanha', idiomas: ['de'], regiao: 'EU' }, IT: { nome: 'Itália', idiomas: ['it'], regiao: 'EU' },
};
export const GRUPOS_PAISES = {
  'Brasil': ['BR'], 'LATAM': ['MX', 'AR', 'CO', 'CL', 'PE', 'EC'], 'Estados Unidos': ['US'],
  'Europa e outros': ['CA', 'GB', 'AU', 'ES', 'PT', 'FR', 'DE', 'IT'],
};

// Sementes de intenção comercial (descoberta). Não provam nada sozinhas.
export const SEMENTES_BASE = {
  pt: ['acesso imediato', 'material completo', 'baixe agora', 'método passo a passo', 'guia definitivo', 'pagamento único', 'assista ao vídeo', 'garanta seu acesso', 'garantia de 7 dias', 'pdf', 'e-book'],
  es: ['acceso inmediato', 'guía completa', 'descarga ahora', 'pago único', 'mira el video', 'método paso a paso', 'obtén acceso', 'garantía de 7 días', 'libro digital'],
  en: ['instant access', 'one-time payment', 'digital guide', 'download now', 'watch this video', 'step-by-step method', 'get access today', 'money-back guarantee', 'ebook'],
  fr: ['accès immédiat', 'guide complet', 'téléchargez maintenant', 'paiement unique', 'regardez la vidéo'],
  de: ['sofortiger zugang', 'kompletter leitfaden', 'jetzt herunterladen', 'einmalzahlung', 'video ansehen'],
  it: ['accesso immediato', 'guida completa', 'scarica ora', 'pagamento unico', 'guarda il video'],
};

// Nichos → subnichos → sementes por idioma
export const NICHOS = {
  'Religião e espiritualidade': {
    sub: ['Orações', 'Devocionais', 'Prosperidade espiritual', 'Batalha espiritual'],
    pt: ['oração poderosa', 'devocional diário', 'salmos para', 'oração da madrugada', 'frequência dos milagres', 'batalha espiritual'],
    es: ['oración poderosa', 'devocional diario', 'salmos para', 'oración de la madrugada'], en: ['powerful prayer', 'daily devotional', 'psalms for', 'prayer for'],
  },
  'Catolicismo': { sub: ['Terço', 'Novenas', 'Santos'], pt: ['terço mariano', 'novena poderosa', 'nossa senhora', 'padre aula'], es: ['santo rosario', 'novena poderosa', 'virgen maría'], en: ['holy rosary', 'catholic prayer', 'novena'] },
  'Cristianismo evangélico': { sub: ['Jejum', 'Pregação', 'Louvor'], pt: ['jejum de daniel', 'palavra profética', 'propósito de deus', 'mulher virtuosa'], es: ['ayuno de daniel', 'propósito de dios', 'mujer virtuosa'], en: ['daniel fast', 'gods purpose', 'christian women'] },
  'Estudos bíblicos': { sub: ['Parábolas', 'Livros da Bíblia', 'Interpretação'], pt: ['estudo bíblico', 'interpretar a bíblia', 'parábolas de jesus', 'bíblia em 1 ano'], es: ['estudio bíblico', 'entender la biblia', 'parábolas de jesús'], en: ['bible study', 'understand the bible', 'parables of jesus'] },
  'Desenvolvimento pessoal': { sub: ['Autoestima', 'Disciplina', 'Procrastinação'], pt: ['autoestima', 'parar de procrastinar', 'disciplina diária', 'inteligência emocional'], es: ['autoestima', 'dejar de procrastinar', 'inteligencia emocional'], en: ['self esteem', 'stop procrastinating', 'emotional intelligence'] },
  'Relacionamentos': { sub: ['Reconquista', 'Casamento', 'Sedução'], pt: ['reconquistar ex', 'casamento feliz', 'fazer ele se apaixonar', 'dependência emocional'], es: ['recuperar a tu ex', 'matrimonio feliz', 'que se enamore de ti'], en: ['get your ex back', 'make him fall in love', 'save your marriage'] },
  'Psicologia': { sub: ['Ansiedade', 'Traumas', 'TDAH adulto'], pt: ['controlar a ansiedade', 'crise de ansiedade', 'curar traumas', 'pensamentos negativos'], es: ['controlar la ansiedad', 'sanar heridas', 'pensamientos negativos'], en: ['stop anxiety', 'overthinking', 'heal trauma'] },
  'Saúde e bem-estar': { sub: ['Dores', 'Sono', 'Doenças crônicas'], pt: ['dor no joelho', 'dor na coluna', 'dormir melhor', 'diabetes controle', 'artrose'], es: ['dolor de rodilla', 'dormir mejor', 'controlar la diabetes'], en: ['knee pain relief', 'sleep better', 'blood sugar'] },
  'Emagrecimento': { sub: ['Dietas', 'Jejum', 'Receitas fit'], pt: ['emagrecer rápido', 'secar barriga', 'jejum intermitente', 'cardápio para emagrecer'], es: ['bajar de peso', 'abdomen plano', 'ayuno intermitente'], en: ['lose belly fat', 'weight loss plan', 'intermittent fasting'] },
  'Alimentação e receitas': { sub: ['Sem glúten', 'Low carb', 'Receitas para vender'], pt: ['receitas sem glúten', 'receitas low carb', 'doces para vender', 'marmitas fit'], es: ['recetas sin gluten', 'postres para vender', 'recetas saludables'], en: ['gluten free recipes', 'keto recipes', 'healthy recipes ebook'] },
  'Educação': { sub: ['Idiomas', 'Alfabetização', 'Redação'], pt: ['aprender inglês', 'alfabetização infantil', 'redação nota mil', 'inglês visual'], es: ['aprender inglés', 'lectoescritura', 'inglés fácil'], en: ['learn spanish', 'phonics', 'reading for kids'] },
  'Medicina, enfermagem e fisioterapia': { sub: ['Resumos', 'Mapas', 'Provas'], pt: ['enfermagem resumos', 'mapas mentais medicina', 'farmacologia', 'fisioterapia exercícios'], es: ['enfermería resúmenes', 'mapas mentales medicina'], en: ['nursing cheat sheets', 'nclex study guide'] },
  'Concursos públicos': { sub: ['Apostilas', 'Questões', 'Mapas'], pt: ['apostila concurso', 'questões comentadas', 'mapas mentais concurso', 'concurso inss'], es: ['oposiciones temario', 'examen de admisión'], en: ['exam prep guide'] },
  'Produtividade': { sub: ['Planners', 'Organização', 'Notion'], pt: ['planner digital', 'organização da rotina', 'templates notion'], es: ['planificador digital', 'organizar tu rutina'], en: ['digital planner', 'notion templates'] },
  'Finanças pessoais': { sub: ['Dívidas', 'Orçamento', 'Investir'], pt: ['sair das dívidas', 'planilha financeira', 'organizar finanças'], es: ['salir de deudas', 'finanzas personales'], en: ['budget planner', 'get out of debt'] },
  'Empreendedorismo': { sub: ['Renda extra', 'Delivery', 'Vendas online'], pt: ['renda extra em casa', 'negócio próprio', 'vender pelo whatsapp', 'primeira venda online'], es: ['ingresos extra', 'negocio desde casa'], en: ['side hustle', 'make money online'] },
  'Artesanato': { sub: ['Crochê', 'Costura', 'Velas e sabonetes'], pt: ['crochê para iniciantes', 'moldes de costura', 'amigurumi', 'velas aromáticas'], es: ['crochet para principiantes', 'moldes de costura', 'amigurumi'], en: ['crochet patterns', 'sewing patterns pdf'] },
  'Música': { sub: ['Violão', 'Teclado', 'Canto'], pt: ['violão iniciante', 'teclado do zero', 'aprender a cantar'], es: ['guitarra para principiantes', 'aprender a cantar'], en: ['learn guitar', 'piano for beginners'] },
  'Beleza': { sub: ['Cabelo', 'Skincare caseiro', 'Maquiagem'], pt: ['cabelo crescer', 'skincare caseiro', 'automaquiagem'], es: ['cabello crecer', 'automaquillaje'], en: ['hair growth guide', 'makeup tutorial'] },
  'Maternidade e educação infantil': { sub: ['Sono do bebê', 'Atividades', 'Autismo/TDAH'], pt: ['sono do bebê', 'atividades para crianças', 'autismo atividades', 'birra'], es: ['sueño del bebé', 'actividades para niños', 'berrinches'], en: ['baby sleep', 'toddler activities', 'autism activities'] },
  'Pets': { sub: ['Adestramento', 'Alimentação natural'], pt: ['adestrar cachorro', 'alimentação natural para cães'], es: ['adiestrar perro', 'comida casera para perros'], en: ['dog training', 'homemade dog food'] },
  'Hobbies': { sub: ['Desenho', 'Jardinagem', 'Fotografia'], pt: ['aprender a desenhar', 'horta em casa', 'fotografia com celular'], es: ['aprender a dibujar', 'huerto en casa'], en: ['learn to draw', 'gardening guide'] },
};

/** Monta as buscas de uma mineração. */
export function gerarBuscas({ nichos = ['Todos'], termos = [], idiomas = ['pt'], completo = false }) {
  const lista = [];
  for (const lang of idiomas) {
    if (termos.length) { lista.push(...termos.map((t) => ({ q: t, lang }))); continue; }
    const base = SEMENTES_BASE[lang] || SEMENTES_BASE.en;
    const escolhidos = nichos.includes('Todos') ? Object.keys(NICHOS) : nichos.filter((n) => NICHOS[n]);
    const porNicho = escolhidos.flatMap((n) => (NICHOS[n][lang] || []).slice(0, nichos.includes('Todos') ? (completo ? 2 : 1) : (completo ? 8 : 5)));
    const qtdBase = nichos.includes('Todos') ? (completo ? base.length : 6) : (completo ? 4 : 2);
    lista.push(...porNicho.map((q) => ({ q, lang })), ...base.slice(0, qtdBase).map((q) => ({ q, lang })));
  }
  const vistos = new Set();
  return lista.filter((b) => !vistos.has(b.lang + b.q) && vistos.add(b.lang + b.q));
}

/** Classifica o nicho pelo texto, usando as sementes do catálogo. */
export function detectarNicho(texto, preferido) {
  const t = texto.toLowerCase();
  let melhor = [null, 0];
  for (const [nome, n] of Object.entries(NICHOS)) {
    const termos = [...(n.pt || []), ...(n.es || []), ...(n.en || []), ...n.sub].flatMap((s) => s.toLowerCase().split(' ').filter((w) => w.length > 4));
    const pts = termos.reduce((s, w) => s + (t.includes(w) ? 1 : 0), 0);
    if (pts > melhor[1]) melhor = [nome, pts];
  }
  return melhor[1] >= 2 ? melhor[0] : (preferido && preferido !== 'Todos' ? preferido : 'Outros');
}
