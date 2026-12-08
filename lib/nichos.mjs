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
  pt: ['acesso imediato', 'material completo', 'baixe agora', 'método passo a passo', 'guia definitivo', 'pagamento único', 'assista ao vídeo', 'garanta seu acesso', 'garantia de 7 dias', 'pdf', 'e-book', 'acesso vitalício', 'receba no e-mail', 'receba no whatsapp', 'material digital', 'apostila digital', 'kit digital', 'aulas gravadas', 'só hoje', 'r$ 19,90', 'r$ 27', 'r$ 37', 'r$ 47', 'vídeo até o final', 'compra segura', 'garantia incondicional', 'baixar o pdf'],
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
    pt: ['oração poderosa', 'devocional diário', 'salmos para', 'oração da madrugada', 'frequência dos milagres', 'batalha espiritual', 'oração para dormir', 'oração para prosperidade', 'oração para os filhos', 'oração de 3 minutos', 'amém da madrugada', 'palavra de deus para hoje', 'diário de oração', 'jornada espiritual', 'milagre na sua vida', 'vida financeira destravada', '40 dias de oração', 'oração de cura', 'quebrar maldição', 'oração para o casamento', 'clamor da madrugada', 'salmo 91', 'oração forte', 'propósito com deus', 'devocional em áudio', 'orações em pdf'],
    es: ['oración poderosa', 'devocional diario', 'salmos para', 'oración de la madrugada'], en: ['powerful prayer', 'daily devotional', 'psalms for', 'prayer for'],
  },
  'Catolicismo': { sub: ['Terço', 'Novenas', 'Santos'], pt: ['terço mariano', 'novena poderosa', 'nossa senhora', 'padre aula', 'oração a são miguel arcanjo', 'terço da misericórdia', 'são bento', 'santo antônio', 'santa rita de cássia', 'nossa senhora desatadora dos nós', 'sagrado coração de jesus', 'consagração a nossa senhora', 'anjo da guarda', 'novena de natal', 'santo rosário', 'oração de são josé', 'nossa senhora aparecida', 'santa luzia', 'oração católica', 'livro de orações', 'novena em pdf', 'terço em áudio', 'catecismo', 'santos católicos'], es: ['santo rosario', 'novena poderosa', 'virgen maría'], en: ['holy rosary', 'catholic prayer', 'novena'] },
  'Cristianismo evangélico': { sub: ['Jejum', 'Pregação', 'Louvor'], pt: ['jejum de daniel', 'palavra profética', 'propósito de deus', 'mulher virtuosa', 'mulher sábia', 'devocional para mulheres', 'esboço de pregação', 'pregações prontas', 'louvor e adoração', 'casal cristão', 'namoro cristão', 'ministério infantil', 'escola bíblica dominical', 'mulher de oração', 'homem de deus', 'jejum e oração', 'cristã'], es: ['ayuno de daniel', 'propósito de dios', 'mujer virtuosa'], en: ['daniel fast', 'gods purpose', 'christian women'] },
  'Estudos bíblicos': { sub: ['Parábolas', 'Livros da Bíblia', 'Interpretação'], pt: ['estudo bíblico', 'interpretar a bíblia', 'parábolas de jesus', 'bíblia em 1 ano', 'bíblia explicada', 'curso bíblico', 'mapa da bíblia', 'panorama bíblico', 'bíblia para iniciantes', 'personagens bíblicos', 'histórias bíblicas para crianças', 'atividades bíblicas', 'teologia para leigos', 'cronologia bíblica', 'bíblia ilustrada', 'versículos'], es: ['estudio bíblico', 'entender la biblia', 'parábolas de jesús'], en: ['bible study', 'understand the bible', 'parables of jesus'] },
  'Desenvolvimento pessoal': { sub: ['Autoestima', 'Disciplina', 'Procrastinação'], pt: ['autoestima', 'parar de procrastinar', 'disciplina diária', 'inteligência emocional', 'mudar de vida', 'hábitos diários', 'lei da atração', 'mentalidade', 'confiança', 'falar em público'], es: ['autoestima', 'dejar de procrastinar', 'inteligencia emocional'], en: ['self esteem', 'stop procrastinating', 'emotional intelligence'] },
  'Relacionamentos': { sub: ['Reconquista', 'Casamento', 'Sedução'], pt: ['reconquistar ex', 'casamento feliz', 'fazer ele se apaixonar', 'dependência emocional', 'linguagem corporal', 'ele não me valoriza', 'casamento em crise', 'sedução', 'conquistar um homem'], es: ['recuperar a tu ex', 'matrimonio feliz', 'que se enamore de ti'], en: ['get your ex back', 'make him fall in love', 'save your marriage'] },
  'Psicologia': { sub: ['Ansiedade', 'Traumas', 'TDAH adulto'], pt: ['controlar a ansiedade', 'crise de ansiedade', 'curar traumas', 'pensamentos negativos', 'ansiedade', 'depressão', 'tdah adulto', 'autossabotagem', 'síndrome do pânico'], es: ['controlar la ansiedad', 'sanar heridas', 'pensamientos negativos'], en: ['stop anxiety', 'overthinking', 'heal trauma'] },
  'Saúde e bem-estar': { sub: ['Dores', 'Sono', 'Doenças crônicas'], pt: ['dor no joelho', 'dor na coluna', 'dormir melhor', 'diabetes controle', 'artrose', 'pressão alta', 'fibromialgia', 'labirintite', 'zumbido no ouvido', 'tireoide', 'gastrite', 'enxaqueca', 'varizes'], es: ['dolor de rodilla', 'dormir mejor', 'controlar la diabetes'], en: ['knee pain relief', 'sleep better', 'blood sugar'] },
  'Emagrecimento': { sub: ['Dietas', 'Jejum', 'Receitas fit'], pt: ['emagrecer rápido', 'secar barriga', 'jejum intermitente', 'cardápio para emagrecer', 'receitas para emagrecer', 'chá para emagrecer', 'desafio 21 dias', 'dieta para mulheres', 'emagrecer depois dos 40'], es: ['bajar de peso', 'abdomen plano', 'ayuno intermitente'], en: ['lose belly fat', 'weight loss plan', 'intermittent fasting'] },
  'Alimentação e receitas': { sub: ['Sem glúten', 'Low carb', 'Receitas para vender'], pt: ['receitas sem glúten', 'receitas low carb', 'doces para vender', 'marmitas fit', 'receitas fáceis', 'bolos caseiros', 'pão caseiro', 'salgados para vender', 'receitas da vovó', 'air fryer receitas'], es: ['recetas sin gluten', 'postres para vender', 'recetas saludables'], en: ['gluten free recipes', 'keto recipes', 'healthy recipes ebook'] },
  'Educação': { sub: ['Idiomas', 'Alfabetização', 'Redação'], pt: ['aprender inglês', 'alfabetização infantil', 'redação nota mil', 'inglês visual', 'inglês para iniciantes', 'espanhol fácil', 'caligrafia', 'matemática básica', 'leitura infantil', 'atividades pedagógicas'], es: ['aprender inglés', 'lectoescritura', 'inglés fácil'], en: ['learn spanish', 'phonics', 'reading for kids'] },
  'Medicina, enfermagem e fisioterapia': { sub: ['Resumos', 'Mapas', 'Provas'], pt: ['enfermagem resumos', 'mapas mentais medicina', 'farmacologia', 'fisioterapia exercícios', 'técnico de enfermagem', 'cálculo de medicação', 'anatomia', 'pilates exercícios'], es: ['enfermería resúmenes', 'mapas mentales medicina'], en: ['nursing cheat sheets', 'nclex study guide'] },
  'Concursos públicos': { sub: ['Apostilas', 'Questões', 'Mapas'], pt: ['apostila concurso', 'questões comentadas', 'mapas mentais concurso', 'concurso inss', 'concurso polícia', 'concurso prefeitura', 'apostila pdf'], es: ['oposiciones temario', 'examen de admisión'], en: ['exam prep guide'] },
  'Produtividade': { sub: ['Planners', 'Organização', 'Notion'], pt: ['planner digital', 'organização da rotina', 'templates notion', 'planner 2027', 'agenda digital', 'organização da casa', 'checklist'], es: ['planificador digital', 'organizar tu rutina'], en: ['digital planner', 'notion templates'] },
  'Finanças pessoais': { sub: ['Dívidas', 'Orçamento', 'Investir'], pt: ['sair das dívidas', 'planilha financeira', 'organizar finanças', 'nome limpo', 'controle financeiro', 'investir pouco'], es: ['salir de deudas', 'finanzas personales'], en: ['budget planner', 'get out of debt'] },
  'Empreendedorismo': { sub: ['Renda extra', 'Delivery', 'Vendas online'], pt: ['renda extra em casa', 'negócio próprio', 'vender pelo whatsapp', 'primeira venda online', 'ganhar dinheiro em casa', 'vender na internet', 'mei', 'doces para vender'], es: ['ingresos extra', 'negocio desde casa'], en: ['side hustle', 'make money online'] },
  'Artesanato': { sub: ['Crochê', 'Costura', 'Velas e sabonetes'], pt: ['crochê para iniciantes', 'moldes de costura', 'amigurumi', 'velas aromáticas', 'bordado', 'macramê', 'biscuit', 'tapete de crochê', 'bolsas de crochê', 'resina'], es: ['crochet para principiantes', 'moldes de costura', 'amigurumi'], en: ['crochet patterns', 'sewing patterns pdf'] },
  'Música': { sub: ['Violão', 'Teclado', 'Canto'], pt: ['violão iniciante', 'teclado do zero', 'aprender a cantar', 'teoria musical', 'ukulele', 'cifras', 'louvores no violão'], es: ['guitarra para principiantes', 'aprender a cantar'], en: ['learn guitar', 'piano for beginners'] },
  'Beleza': { sub: ['Cabelo', 'Skincare caseiro', 'Maquiagem'], pt: ['cabelo crescer', 'skincare caseiro', 'automaquiagem', 'unhas', 'cabelo cacheado', 'sobrancelha'], es: ['cabello crecer', 'automaquillaje'], en: ['hair growth guide', 'makeup tutorial'] },
  'Maternidade e educação infantil': { sub: ['Sono do bebê', 'Atividades', 'Autismo/TDAH'], pt: ['sono do bebê', 'atividades para crianças', 'autismo atividades', 'birra', 'desfralde', 'introdução alimentar', 'atividades montessori', 'gravidez'], es: ['sueño del bebé', 'actividades para niños', 'berrinches'], en: ['baby sleep', 'toddler activities', 'autism activities'] },
  'Pets': { sub: ['Adestramento', 'Alimentação natural'], pt: ['adestrar cachorro', 'alimentação natural para cães', 'gato', 'cachorro latindo'], es: ['adiestrar perro', 'comida casera para perros'], en: ['dog training', 'homemade dog food'] },
  'Hobbies': { sub: ['Desenho', 'Jardinagem', 'Fotografia'], pt: ['aprender a desenhar', 'horta em casa', 'fotografia com celular', 'pintura em tela', 'lettering', 'xadrez', 'origami'], es: ['aprender a dibujar', 'huerto en casa'], en: ['learn to draw', 'gardening guide'] },
};

// Nichos com mais buscas por rodada quando o filtro é "Todos" (foco do usuário: ofertas religiosas)
export const NICHOS_PRIORITARIOS = new Set(['Religião e espiritualidade', 'Catolicismo', 'Cristianismo evangélico', 'Estudos bíblicos']);

/** Monta as buscas de uma mineração. "rodada" faz o rodízio: cada mineração pega os PRÓXIMOS termos de cada nicho. */
export function gerarBuscas({ nichos = ['Todos'], termos = [], idiomas = ['pt'], completo = false, rodada = 0 }) {
  const pegar = (arr, n) => {
    if (!arr.length || n <= 0) return [];
    const ini = (rodada * n) % arr.length;
    return Array.from({ length: Math.min(n, arr.length) }, (_, i) => arr[(ini + i) % arr.length]);
  };
  const todos = nichos.includes('Todos');
  const lista = [];
  for (const lang of idiomas) {
    if (termos.length) { lista.push(...termos.map((t) => ({ q: t, lang }))); continue; }
    const base = SEMENTES_BASE[lang] || SEMENTES_BASE.en;
    const escolhidos = todos ? Object.keys(NICHOS) : nichos.filter((n) => NICHOS[n]);
    // prioritários primeiro, para não serem cortados pelo limite de buscas
    escolhidos.sort((a, b) => NICHOS_PRIORITARIOS.has(b) - NICHOS_PRIORITARIOS.has(a));
    const qtd = (n) => (todos ? (NICHOS_PRIORITARIOS.has(n) ? (completo ? 5 : 3) : (completo ? 2 : 1)) : (completo ? 8 : 5));
    const porNicho = escolhidos.flatMap((n) => pegar(NICHOS[n][lang] || [], qtd(n)));
    lista.push(...porNicho.map((q) => ({ q, lang })), ...pegar(base, todos ? (completo ? 8 : 5) : (completo ? 4 : 2)).map((q) => ({ q, lang })));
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
