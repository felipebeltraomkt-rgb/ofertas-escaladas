// Servidor local só para pré-visualizar a pasta site/ (desenvolvimento)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const raiz = path.resolve('site');
const tipos = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.jpg': 'image/jpeg' };
http.createServer((req, res) => {
  const f = path.join(raiz, decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  if (!f.startsWith(raiz) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(5600, () => console.log('http://localhost:5600'));
