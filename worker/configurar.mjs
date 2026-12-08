// Configuração única do servidor do painel (roda no computador, uma vez):
//  1. publica o Worker no Cloudflare (conta gratuita)
//  2. cria o GitHub App pelo "manifest" (um clique em "Create GitHub App")
//  3. guarda as credenciais SÓ como secrets do Worker (nada vai para disco, repositório ou navegador)
//  4. abre a tela de instalação do App no repositório (um clique em "Install")
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const wr = (args, input) => spawnSync('npx', ['--yes', 'wrangler@4', ...args], { cwd: DIR, input, encoding: 'utf8', shell: true });
const segredo = (nome, valor) => { const r = wr(['secret', 'put', nome], valor); if (r.status) throw new Error(`secret ${nome}: ${r.stderr}`); console.log(`✔ secret ${nome} salvo no Cloudflare`); };
const abrir = (u) => execSync(process.platform === 'win32' ? `start "" "${u}"` : `open "${u}"`);

const dep = wr(['deploy']);
console.log(dep.stdout, dep.stderr);
const url = (dep.stdout.match(/https:\/\/[^\s]+\.workers\.dev/) || [])[0];
if (!url) { console.error('Não consegui publicar o Worker.'); process.exit(1); }
fs.writeFileSync(path.join(DIR, '..', 'painel', 'backend.json'), JSON.stringify({ url }) + '\n');
console.log('✔ Worker publicado em', url);
segredo('SESSION_SECRET', crypto.randomBytes(32).toString('hex'));

const toml = fs.readFileSync(path.join(DIR, 'wrangler.toml'), 'utf8');
const ORIGIN = toml.match(/ORIGIN = "([^"]+)"/)[1];
const PORTA = 5599, estado = crypto.randomBytes(8).toString('hex');
const manifesto = {
  name: `Minerador de Ofertas ${crypto.randomBytes(2).toString('hex')}`, url: ORIGIN, public: false,
  redirect_url: `http://localhost:${PORTA}/criado`, callback_urls: [`${url}/auth/retorno`],
  hook_attributes: { url: `${url}/webhook`, active: false },
  default_permissions: { actions: 'write', metadata: 'read' },
};
const srv = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://localhost:${PORTA}`);
  if (u.pathname === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(`<form id=f method=post action="https://github.com/settings/apps/new?state=${estado}"><input type=hidden name=manifest value='${JSON.stringify(manifesto).replace(/'/g, '&#39;')}'></form><p>Abrindo o GitHub…</p><script>f.submit()</script>`);
    return;
  }
  if (u.pathname === '/criado' && u.searchParams.get('state') === estado) {
    try {
      const r = await fetch(`https://api.github.com/app-manifests/${u.searchParams.get('code')}/conversions`, { method: 'POST', headers: { Accept: 'application/vnd.github+json' } });
      const app = await r.json();
      if (!app.id) throw new Error(JSON.stringify(app));
      segredo('GH_APP_ID', String(app.id));
      segredo('GH_CLIENT_ID', app.client_id);
      segredo('GH_CLIENT_SECRET', app.client_secret);
      segredo('GH_APP_PRIVATE_KEY', crypto.createPrivateKey(app.pem).export({ type: 'pkcs8', format: 'pem' }));
      res.writeHead(302, { Location: `https://github.com/apps/${app.slug}/installations/new` });
      res.end();
      console.log(`✔ GitHub App "${app.name}" criado. Falta só instalar no repositório (a página já abriu).`);
      setTimeout(() => process.exit(0), 1500);
    } catch (e) { res.writeHead(500); res.end('Erro: ' + e.message); console.error(e); }
    return;
  }
  res.writeHead(404); res.end();
});
srv.listen(PORTA, () => { console.log('Abrindo o GitHub para criar o App…'); abrir(`http://localhost:${PORTA}/`); });
