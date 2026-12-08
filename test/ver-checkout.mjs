// Calibração: mostra os trechos com preço do checkout de uma página real (não altera dados).
import { abrirFonte } from '../lib/fonte-meta.mjs';
import { analisarPagina } from '../lib/pagina.mjs';

const fonte = await abrirFonte();
const page = await fonte.pagina();
for (const u of process.argv.slice(2)) {
  const p = await analisarPagina(fonte.ctx, page, u, {});
  console.log('\n==', u, '\ncheckouts:', p.checkouts?.slice(0, 4));
  const pr = (p.texto || '').match(/.{0,60}(R\$|US\$|\$)\s?\d[\d.,]*.{0,40}/g);
  console.log('preços na página:', pr?.slice(0, 8));
  if (p.checkout) {
    const c = await fonte.ctx.newPage();
    await c.goto(p.checkout, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    await new Promise((r) => setTimeout(r, 6000));
    const t = await c.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')).catch(() => '');
    console.log('preços no checkout:', t.match(/.{0,70}(R\$|US\$)\s?\d[\d.,]*.{0,40}/g)?.slice(0, 10));
    await c.close();
  }
}
await fonte.fechar();
