// SERVIDOR DO PAINEL (Cloudflare Worker, plano gratuito)
// - Guarda as credenciais do GitHub SÓ aqui (secrets do Worker). O navegador nunca vê token nenhum.
// - Usa um GitHub App: cada chamada gera um token temporário (1 h) restrito a este repositório.
// - Login persistente com a conta do GitHub (só os logins autorizados), sessão em cookie HttpOnly assinado.
// - Protege contra disparos de terceiros: login, checagem de origem, limite de requisições e trava de concorrência.
//
// Secrets (wrangler secret put): GH_APP_ID, GH_APP_PRIVATE_KEY (PKCS#8), GH_CLIENT_ID, GH_CLIENT_SECRET, SESSION_SECRET
// Vars (wrangler.toml): REPO, ALLOWED_LOGINS, ORIGIN

const enc = new TextEncoder();
const ATIVOS = ['queued', 'in_progress', 'waiting', 'pending', 'requested'];
const PASSOS = ['Iniciando mineração', 'Buscando novos anúncios', 'Identificando ofertas', 'Validando páginas de vendas', 'Eliminando ofertas irrelevantes', 'Analisando sinais de escala', 'Atualizando banco de dados', 'Mineração concluída'];
const TIPOS_ACAO = ['descartar', 'restaurar', 'monitorar', 'desmonitorar', 'favoritar', 'desfavoritar', 'config'];

// ---------- utilidades ----------
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlTxt = (s) => b64url(enc.encode(s));
const deB64url = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

async function hmac(segredo, dados) {
  const k = await crypto.subtle.importKey('raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64url(await crypto.subtle.sign('HMAC', k, enc.encode(dados)));
}
async function assinar(env, obj) { const p = b64urlTxt(JSON.stringify(obj)); return `${p}.${await hmac(env.SESSION_SECRET, p)}`; }
async function verificar(env, token) {
  if (!token || !token.includes('.')) return null;
  const [p, s] = token.split('.');
  if (s !== (await hmac(env.SESSION_SECRET, p))) return null;
  try { const o = JSON.parse(deB64url(p)); return o.exp > Date.now() ? o : null; } catch (e) { return null; }
}
const cookie = (req, nome) => (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(nome + '='))?.slice(nome.length + 1);

function cors(env, extra = {}) {
  return { 'Access-Control-Allow-Origin': env.ORIGIN, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', Vary: 'Origin', ...extra };
}
const json = (env, obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), { status, headers: cors(env, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra }) });

// ---------- GitHub App: token temporário ----------
function pemParaBuffer(pem) {
  const b = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  return Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer;
}
let cacheToken = null;
async function tokenApp(env) {
  if (cacheToken && cacheToken.exp - Date.now() > 5 * 60000) return cacheToken.token;
  const agora = Math.floor(Date.now() / 1000);
  const corpo = `${b64urlTxt(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64urlTxt(JSON.stringify({ iat: agora - 60, exp: agora + 540, iss: env.GH_APP_ID }))}`;
  const chave = await crypto.subtle.importKey('pkcs8', pemParaBuffer(env.GH_APP_PRIVATE_KEY), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const jwt = `${corpo}.${b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, enc.encode(corpo)))}`;
  const h = { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github+json', 'User-Agent': 'minerador-painel' };
  const inst = await fetch(`https://api.github.com/repos/${env.REPO}/installation`, { headers: h });
  if (!inst.ok) throw new Error('O GitHub App não está instalado no repositório.');
  const { id } = await inst.json();
  const r = await fetch(`https://api.github.com/app/installations/${id}/access_tokens`, {
    method: 'POST', headers: h, body: JSON.stringify({ repositories: [env.REPO.split('/')[1]], permissions: { actions: 'write', metadata: 'read' } }),
  });
  if (!r.ok) throw new Error('Não foi possível gerar o token temporário do GitHub.');
  const t = await r.json();
  cacheToken = { token: t.token, exp: Date.parse(t.expires_at) };
  return t.token;
}
async function gh(env, caminho, opcoes = {}) {
  const token = await tokenApp(env);
  const r = await fetch(`https://api.github.com/repos/${env.REPO}${caminho}`, {
    ...opcoes, headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'minerador-painel', 'X-GitHub-Api-Version': '2022-11-28', ...(opcoes.body ? { 'content-type': 'application/json' } : {}) },
  });
  if (!r.ok && r.status !== 204) { const t = await r.text(); throw new Error(`GitHub respondeu ${r.status}: ${t.slice(0, 200)}`); }
  return r.status === 204 ? null : r.json();
}
const disparar = (env, wf, inputs) => gh(env, `/actions/workflows/${wf}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: 'main', inputs }) });

// ---------- status real da mineração ----------
let cacheStatus = { t: 0, v: null };
const naoMinerou = new Map(); // execuções da agenda já concluídas que só conferiram o horário (imutáveis)
async function statusMineracao(env) {
  if (Date.now() - cacheStatus.t < 4000) return cacheStatus.v;
  const { workflow_runs: runs } = await gh(env, '/actions/workflows/minerar.yml/runs?per_page=10');
  let escolhida = null, passos = [];
  for (const run of runs) {
    if (naoMinerou.has(run.id)) continue;
    const { jobs } = await gh(env, `/actions/runs/${run.id}/jobs`);
    const steps = jobs[0]?.steps || [];
    const agenda = steps.find((x) => x.name === 'Verificar agenda');
    const busca = steps.find((x) => x.name === 'Buscando novos anúncios');
    if (run.event === 'schedule') {
      if (agenda?.status !== 'completed') continue; // ainda não se sabe se vai minerar
      if (!busca || busca.conclusion === 'skipped') { if (run.status === 'completed') naoMinerou.set(run.id, 1); continue; }
    }
    escolhida = run; passos = steps; break;
  }
  const v = escolhida && {
    id: escolhida.id, status: escolhida.status, conclusao: escolhida.conclusion, gatilho: escolhida.event, inicio: escolhida.run_started_at || escolhida.created_at,
    fim: escolhida.status === 'completed' ? escolhida.updated_at : null, link: escolhida.html_url,
    passos: passos.filter((x) => PASSOS.includes(x.name)).map((x) => ({ nome: x.name, status: x.status, conclusao: x.conclusion })),
    passoAtual: passos.find((x) => x.status === 'in_progress' && PASSOS.includes(x.name))?.name || null,
  };
  cacheStatus = { t: Date.now(), v };
  return v;
}

// ---------- limite de requisições (por login) ----------
async function limitar(env, chave) {
  if (!env.LIMITE) return true; // binding de rate limit do Cloudflare (wrangler.toml)
  const { success } = await env.LIMITE.limit({ key: chave });
  return success;
}
const texto = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, max);

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env, { 'Access-Control-Max-Age': '86400' }) });

    // ----- Login com GitHub (persistente) -----
    if (u.pathname === '/auth/entrar') {
      const volta = u.searchParams.get('volta') || env.ORIGIN;
      if (!volta.startsWith(env.ORIGIN)) return new Response('Origem não permitida', { status: 400 });
      const state = await assinar(env, { volta, exp: Date.now() + 10 * 60000, n: crypto.randomUUID() });
      const dest = new URL('https://github.com/login/oauth/authorize');
      dest.searchParams.set('client_id', env.GH_CLIENT_ID);
      dest.searchParams.set('redirect_uri', `${u.origin}/auth/retorno`);
      dest.searchParams.set('state', state);
      dest.searchParams.set('allow_signup', 'false');
      return Response.redirect(dest.href, 302);
    }
    if (u.pathname === '/auth/retorno') {
      const st = await verificar(env, u.searchParams.get('state'));
      if (!st) return new Response('Login expirado. Volte ao painel e clique em Entrar de novo.', { status: 400 });
      const r = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST', headers: { Accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ client_id: env.GH_CLIENT_ID, client_secret: env.GH_CLIENT_SECRET, code: u.searchParams.get('code') }),
      });
      const { access_token } = await r.json();
      if (!access_token) return new Response('O GitHub não confirmou o login.', { status: 401 });
      const eu = await (await fetch('https://api.github.com/user', { headers: { Authorization: `Bearer ${access_token}`, 'User-Agent': 'minerador-painel' } })).json();
      // o token do usuário é descartado aqui: só precisávamos saber quem é
      const permitidos = env.ALLOWED_LOGINS.toLowerCase().split(',').map((s) => s.trim());
      if (!permitidos.includes(String(eu.login).toLowerCase())) return new Response('Esta conta não tem acesso a este painel.', { status: 403 });
      // código de uso único (2 min) vai no fragmento da URL; o painel troca pelo cookie de sessão
      const codigo = await assinar(env, { login: eu.login, exp: Date.now() + 2 * 60000, tipo: 'troca' });
      return Response.redirect(`${st.volta.split('#')[0]}#sessao=${codigo}`, 302);
    }
    if (u.pathname === '/auth/sessao' && req.method === 'POST') {
      if (req.headers.get('origin') !== env.ORIGIN) return json(env, { erro: 'origem não permitida' }, 403);
      const { codigo } = await req.json().catch(() => ({}));
      const c = await verificar(env, codigo);
      if (!c || c.tipo !== 'troca') return json(env, { erro: 'código inválido ou expirado' }, 401);
      const sessao = await assinar(env, { login: c.login, exp: Date.now() + 365 * 864e5 });
      return json(env, { login: c.login }, 200, { 'Set-Cookie': `sessao=${sessao}; Path=/; Max-Age=${365 * 86400}; HttpOnly; Secure; SameSite=None; Partitioned` });
    }
    if (u.pathname === '/auth/sair' && req.method === 'POST') return json(env, { ok: true }, 200, { 'Set-Cookie': 'sessao=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned' });

    // ----- API (exige sessão) -----
    if (!u.pathname.startsWith('/api/')) return new Response('Minerador: servidor do painel', { status: 200 });
    const s = await verificar(env, cookie(req, 'sessao'));
    if (!s) return json(env, { erro: 'não autenticado' }, 401);
    if (req.method === 'POST') {
      if (req.headers.get('origin') !== env.ORIGIN) return json(env, { erro: 'origem não permitida' }, 403);
      if (!(req.headers.get('content-type') || '').includes('application/json')) return json(env, { erro: 'formato inválido' }, 415);
      if (!(await limitar(env, s.login))) return json(env, { erro: 'Muitas ações em sequência. Aguarde um minuto.' }, 429);
    }
    const corpo = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    try {
      if (u.pathname === '/api/status') return json(env, { login: s.login, atual: await statusMineracao(env) });

      if (u.pathname === '/api/minerar' && req.method === 'POST') {
        const atual = await statusMineracao(env);
        if (atual && ATIVOS.includes(atual.status)) return json(env, { erro: 'Já existe uma mineração em andamento. Acompanhe o progresso em "Minerar agora".' }, 409);
        if (atual && atual.gatilho === 'workflow_dispatch' && Date.now() - Date.parse(atual.inicio) < 10 * 60000) return json(env, { erro: 'Uma mineração acabou de ser feita. Aguarde alguns minutos antes de pedir outra.' }, 429);
        const pedido = `${s.login}-${Date.now().toString(36)}`;
        await disparar(env, 'minerar.yml', { paises: texto(corpo.paises, 200), nichos: texto(corpo.nichos, 400), termos: texto(corpo.termos, 300), modo: corpo.modo === 'completa' ? 'completa' : 'rapida', pedido });
        cacheStatus.t = 0;
        return json(env, { ok: true, pedido, mensagem: 'Mineração iniciada. O progresso aparece em "Minerar agora".' });
      }
      if (u.pathname === '/api/acao' && req.method === 'POST') {
        if (!TIPOS_ACAO.includes(corpo.tipo)) return json(env, { erro: 'ação desconhecida' }, 400);
        await disparar(env, 'acao.yml', { tipo: corpo.tipo, chave: texto(corpo.chave, 300), motivo: texto(corpo.motivo, 200), valor: texto(corpo.valor, 3000) });
        return json(env, { ok: true });
      }
      if (u.pathname === '/api/concorrencia' && req.method === 'POST') {
        if (!/^[a-f0-9]{12}$/.test(corpo.id || '')) return json(env, { erro: 'oferta inválida' }, 400);
        await disparar(env, 'concorrencia.yml', { id: corpo.id, paises: texto(corpo.paises, 100) || 'US,MX,ES', termos: texto(corpo.termos, 300) });
        return json(env, { ok: true });
      }
      return json(env, { erro: 'rota não encontrada' }, 404);
    } catch (e) {
      return json(env, { erro: e.message }, 502);
    }
  },
};
