// node prove/schermate.js <cartella> [scala caratteri] [w] [h] [dark] — fotografa gli stati e misura.
const { chromium } = require('playwright-core');
const http = require('http'), fs = require('fs'), path = require('path');
const [dove, scala = '1.3', w = '384', h = '832', tema = 'light'] = process.argv.slice(2);
const radice = path.join(__dirname, '..');
const srv = http.createServer((q, r) => { const f = path.join(radice, q.url.split('?')[0]); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' }[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const STATI = {
  vuoto: {}, 'due-angoli': { alpha: '30°', beta: '90°' }, trenta: { c: '10', alpha: '30°', gamma: '90°' },
  equilatero: { a: '6', b: '6', c: '6' }, doppio: { a: '4', b: '5', gamma: '30°' }, 'due-soluzioni': { a: '1', b: '√3', alpha: '30°' },
  ventisette: { a: '√27', b: '√12', gamma: '60°' },
  errore: { a: '4', b: '10', alpha: '45°' }, brutto: { a: '7,35', b: '12,8', gamma: '37°15′20″' }, sottile: { a: '1', b: '12', gamma: '20°' },
  decimali: { a: '5', b: '5√3', gamma: '90°', modo: 1 }, lungo: { a: '(3+√5)/2', b: '√6+√2', gamma: '75°' }, tuttilati: { a: '7', b: '8', c: '10' }
};
srv.listen(0, async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const url = `http://127.0.0.1:${srv.address().port}/trigon.html`;
  await Promise.all(Object.entries(STATI).map(async ([nome, testi]) => {
    const cx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1.5, colorScheme: tema, hasTouch: true });
    const p = await cx.newPage(); const err = [];
    p.on('console', m => m.type() === 'error' && err.push(m.text())); p.on('pageerror', e => err.push(e.message));
    await p.addInitScript(k => { window.TrigonTelefono = { scala: () => k }; }, +scala);
    await p.addInitScript(t => { if (!localStorage.trigon) localStorage.trigon = JSON.stringify({ testi: { ...t, modo: undefined }, ordine: Object.keys(t), modo: t.modo ? 'decimali' : 'radicali' }); }, testi);
    await p.goto(url); await p.waitForTimeout(300);
    const foto = async s => { await p.evaluate(() => { const f = document.getElementById('figura'); f.style.marginBottom = f.style.marginBottom ? '' : '1px'; }); await p.waitForTimeout(450); await p.screenshot({ path: path.join(dove, `${nome}${s}.png`) }); };
    const misura = () => p.evaluate(() => {
      const out = [];
      if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) out.push('scorre');
      for (const x of document.querySelectorAll('button')) { const r = x.getBoundingClientRect(); if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push(`piccolo ${x.textContent || x.className} ${r.width | 0}x${r.height | 0}`); if (r.width && (r.right > innerWidth + .5 || r.left < 0)) out.push('fuori ' + x.textContent); if (r.width && x.scrollWidth > x.clientWidth + 1) out.push('sborda ' + x.textContent.slice(0, 20)); }
      for (const x of document.querySelectorAll('.valore,.quanto,.riga')) if (x.clientWidth && x.scrollWidth > x.clientWidth + 1) out.push(`taglia ${x.textContent.slice(0, 30)} ${x.scrollWidth}>${x.clientWidth}`);
      for (const x of document.querySelectorAll('.quanto,.valore')) if (x.clientHeight && x.scrollHeight > x.clientHeight + 2) out.push(`alto ${x.textContent.slice(0, 20)} ${x.scrollHeight}>${x.clientHeight}`);
      const t = document.getElementById('tipo'), r = t.getBoundingClientRect();
      if (t.textContent) for (const x of document.querySelectorAll('#disegno text')) { const q = x.getBoundingClientRect(), m = q.height * .25; if (q.left < r.right && q.right > r.left && q.top + m < r.bottom && q.bottom - m > r.top) out.push(`${x.textContent} sopra «${t.textContent}»`); }
      return out;
    });
    if (nome === 'vuoto') for (const [n, x] of [['r1', ['5', '√']], ['r2', ['2', '7']], ['r3', ['/']], ['r4', ['4', '+', '√', '(', '3']]]) { for (const y of x) await p.locator(`[data-tasto="${y}"]`).tap(); await foto('-' + n); }
    await foto(''); const m = await misura();
    if (await p.locator('[data-scheda=passaggi]').isVisible()) {
      if (nome === 'trenta') await p.locator('[data-segno=hc]').click();
      if (nome === 'equilatero') await p.locator('[data-segno=R]').click();
      if (nome === 'brutto') await p.locator('[data-segno=ha]').click();
      await foto('-segno'); if (nome === 'ventisette') { await p.locator('.lato-a').click(); await foto('-scrivo'); m.push(...await misura()); await p.locator('.avanti').click(); }
      await p.locator('[data-scheda=passaggi]').click(); await foto('-passaggi'); m.push(...await misura());
    }
    console.log(nome, m.length || err.length ? JSON.stringify([m, err]) : 'a posto'); await cx.close();
  }));
  await b.close(); srv.close();
});
