// Ferramenta de calibração: abre páginas REAIS e mostra a decisão do classificador (não altera dados).
//   node test/recalibrar.mjs <url> [url...]
import { abrirFonte } from '../lib/fonte-meta.mjs';
import { analisarPagina } from '../lib/pagina.mjs';
import { classificar } from '../lib/classificar.mjs';

const fonte = await abrirFonte();
const page = await fonte.pagina();
for (const u of process.argv.slice(2)) {
  const p = await analisarPagina(fonte.ctx, page, u, {});
  if (p.erro) { console.log(`PENDENTE  ${u}  → ${p.erro}`); continue; }
  const c = classificar({ texto: p.texto, url: p.url, html: p.html, links: p.links, menu: p.menu, checkoutUrls: p.checkouts.join(' ') });
  console.log(`${c.info ? 'APROVA ' : 'REPROVA'}  ${u}\n   → ${c.motivo} · funil ${c.funil} · VSL ${c.vsl} (${c.player || '-'}, ${p.duracao ? Math.round(p.duracao / 60) + ' min' : 'duração ?'}) · preço ${p.preco ? p.preco.moeda + ' ' + p.preco.valor + ' (' + p.precoFonte + ')' : 'não identificado'} · ${c.tipo}`);
}
await fonte.fechar();
