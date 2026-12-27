// node prove/motore.js — verifica del motore: casi noti e migliaia di triangoli a caso.
require('../trigon-esatto.js');
const T = globalThis.Trigon, { LATI, ANG } = T;
let ok = 0, male = 0;
const dati = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, (LATI.includes(k) ? T.leggiLato : T.leggiAngolo)(String(v))]));
const txt = v => v.q ? (T.finito(v.q) || T.qNum(v.q)) + '°' : 'e' in v ? (v.e ? T.eTesto(v.e) : '~' + v.n.toFixed(4)) : '~' + v.n.toFixed(4) + '°';
function caso(o, atteso, i = 0) {
  const r = T.risolvi(dati(o)), t = r.soluzioni?.[i], m = t && T.misure(t);
  for (const [k, v] of Object.entries(atteso)) {
    const x = k === 'errore' ? r.errore || '' : k === 'n' ? String(r.soluzioni?.length) : k === 'tipo' ? T.tipo(t) : txt(t?.[k] || m[k]);
    if (k === 'errore' ? x.includes(v) : x === String(v)) ok++; else { male++; console.log('MALE', JSON.stringify(o), k, '=', x, 'atteso', v); }
  }
  return r;
}
caso({ a: 5, b: 5, gamma: 90 }, { c: '5√2', alpha: '45°', beta: '45°', area: '25/2', tipo: 'Isoscele rettangolo' });
caso({ c: 10, alpha: 30, gamma: 90 }, { a: '5', b: '5√3', beta: '60°', area: '25√3/2', perimetro: '15+5√3', hc: '5√3/2' });
caso({ a: 6, b: 6, c: 6 }, { alpha: '60°', area: '9√3', R: '2√3', r: '√3', ha: '3√3', ba: '3√3', tipo: 'Equilatero' });
caso({ a: 3, b: 4, c: 5 }, { gamma: '90°', area: '6', r: '1', R: '5/2' });
caso({ a: '5√3', b: 5, c: 10 }, { alpha: '60°', beta: '30°', gamma: '90°' });
caso({ a: 5, b: 8, gamma: 60 }, { c: '7', area: '10√3', R: '7√3/3' });
caso({ a: 1, alpha: 45, beta: 60 }, { b: '√6/2', c: '(√3+1)/2'.replace('√3+1', '1+√3'), gamma: '75°' });
caso({ a: 2, b: 2, gamma: 75 }, { alpha: '52.5°' });
caso({ a: 4, b: 5, gamma: 30 }, { c: '√(41−20√3)', area: '5' });
caso({ a: 2, alpha: 36, beta: 72 }, { b: '1+√5', c: '1+√5' });
caso({ a: 1, b: '√3', alpha: 30 }, { n: 2, c: '2', beta: '60°', gamma: '90°' });
caso({ a: 1, b: '√3', alpha: 30 }, { c: '1', beta: '120°', gamma: '30°' }, 1);
caso({ a: 5, b: 10, alpha: 30 }, { n: 1, c: '5√3', beta: '90°' });
caso({ a: 4, b: 10, alpha: 30 }, { errore: 'almeno 5' });
caso({ a: 4, b: 10, alpha: 45 }, { errore: 'almeno 5√2' });
caso({ a: 4, b: 5, alpha: 120 }, { errore: 'più lungo' });
caso({ a: 1, b: 2, c: 4 }, { errore: 'troppo lungo' });
caso({ a: 1, b: 2, c: 3 }, { errore: 'segmento' });
caso({ alpha: 100, beta: 90, a: 1 }, { errore: '190°' });
caso({ a: '√6+√2', b: 4, c: '√6−√2' }, { beta: '90°', alpha: '75°', gamma: '15°' });
caso({ a: 5, b: 7, gamma: '37' }, { alpha: '~45.0215°' });
caso({ a: '√2/2', b: '1/2', gamma: 'π/4' }, { c: '1/2', alpha: '90°' });
caso({ a: 1, b: 1, gamma: '22°30′' }, { alpha: '78.75°' });
// un dato con la radice si mostra sempre semplificato
for (const [scritto, atteso] of Object.entries({ '√27': '3\\sqrt{3}', '√8': '2\\sqrt{2}', '2√12': '4\\sqrt{3}', '√27/2': '\\frac{3\\sqrt{3}}{2}', '10/√2': '5\\sqrt{2}', '√16': '4', '√(3/4)': '\\frac{\\sqrt{3}}{2}', '√100008': '6\\sqrt{2778}', '1,5√8': '3\\sqrt{2}', '5√3': '5\\sqrt{3}', '3/6': '\\frac{3}{6}' })) {
  const x = T.leggiLato(scritto).tex;
  if (x === atteso) ok++; else { male++; console.log('MALE', scritto, '=', x, 'atteso', atteso); }
}
/** Le radici di un intero che contengono ancora un quadrato. */
const daPortareFuori = s => [...s.matchAll(/(?:√|\\sqrt\{)(\d+)(?![\d^])/g)].filter(([x, n], i, tutte) => {
  const dopo = s.slice(tutte[i].index + x.length)[0];
  if (x[0] !== '√' && dopo !== '}') return false;
  for (let k = 2; k * k <= +n; k++) if (+n % (k * k) === 0) return true;
}).map(x => x[0]);
if (daPortareFuori('√27+√2').length === 1 && daPortareFuori('\\sqrt{12}').length === 1) ok++; else { male++; console.log('MALE il controllo non vede √27'); }
for (const o of [{ a: '√27', b: '√12', c: '√48' }, { a: '√27', b: '√12', gamma: 60 }, { a: '√27', b: '√27', gamma: 90 }, { c: '√27', alpha: 30, gamma: 90 }, { a: '√12', b: '√27', alpha: 30 }, { a: '√27', beta: 45, gamma: 75 }]) {
  for (const t of T.risolvi(dati(o)).soluzioni || []) controllaRadici(t, o);
}
function controllaRadici(t, o) {
  const m = T.misure(t), scritte = [...t.passi.flatMap(p => p.m), ...[...LATI.map(x => t[x]), ...Object.values(m)].filter(v => v.e).flatMap(v => [T.eTex(v.e), T.eTesto(v.e)])];
  const resta = scritte.flatMap(daPortareFuori);
  if (resta.length) { male++; console.log('RADICE', JSON.stringify(o), resta.join(' ')); } else ok++;
}
// a caso, dai lati veri: ogni terna di dati deve ritrovare il triangolo di partenza
const rnd = (a, b) => a + Math.random() * (b - a), belli = [15, 30, 45, 60, 75, 90, 105, 120, 135, 36, 18, 22.5, 54];
let esatti = 0, tot = 0;
const t0 = Date.now(); let peggio = 0;
for (let i = 0; i < 2000; i++) {
  const bella = Math.random() < .6;
  let A, B2; do { A = bella ? belli[Math.random() * belli.length | 0] : +rnd(2, 170).toFixed(2); B2 = bella ? belli[Math.random() * belli.length | 0] : +rnd(2, 170).toFixed(2); } while (A + B2 > 178);
  const base = T.risolvi(dati({ a: (1 + Math.random() * 20 | 0) + (Math.random() < .3 ? '√' + (2 + Math.random() * 5 | 0) : ''), alpha: String(A).replace('.', ','), beta: String(B2).replace('.', ',') })).soluzioni[0];
  const k = ['a', 'b', 'c', 'alpha', 'beta', 'gamma'];
  const scelta = [['a','b','c'],['a','b','gamma'],['b','c','alpha'],['a','c','beta'],['a','b','alpha'],['a','b','beta'],['a','c','alpha'],['a','c','gamma'],['b','c','beta'],['b','c','gamma'],['b','alpha','gamma'],['c','alpha','beta']][Math.random() * 12 | 0];
  const d = {}; for (const x of scelta) d[x] = { ...base[x] };
  const t1 = performance.now(), r = T.risolvi(d);
  if (r.errore) { if (Math.min(base.alpha.n, base.beta.n, base.gamma.n) > .5) { male++; console.log('ERR', scelta, A, B2, r.errore); } continue; }
  const vic = t => k.every(x => Math.abs(t[x].n - base[x].n) < 1e-4 * Math.max(1, base[x].n));
  const j = r.soluzioni.findIndex(vic);
  if (j < 0) { male++; console.log('DIVERSO', scelta, A, B2, r.soluzioni.map(t => k.map(x => t[x].n))); continue; }
  for (const t of r.soluzioni) {
    controllaRadici(t, scelta);
    const m = T.misure(t); peggio = Math.max(peggio, performance.now() - t1);
    const s = (t.a.n + t.b.n + t.c.n) / 2, er = Math.sqrt(Math.max(0, s * (s - t.a.n) * (s - t.b.n) * (s - t.c.n)));
    if (Math.abs(er - m.area.n) > 1e-3 * er + 1e-6) { male++; console.log('AREA', er, m.area.n); }
    for (const v of [...LATI.map(x => t[x]), ...Object.values(m)]) { if (bella) { tot++; if (v.e) esatti++; } if (v.e && !/^[\d√()+−\/]+$/.test(T.eTesto(v.e))) { male++; console.log('TESTO', T.eTesto(v.e)); } }
  }
  ok++;
}
console.log(`${ok} giuste, ${male} sbagliate; angoli notevoli: ${(100 * esatti / tot).toFixed(1)}% dei valori in forma esatta; ${Date.now() - t0} ms, il più lento ${peggio.toFixed(1)} ms`);
process.exit(male ? 1 : 0);
