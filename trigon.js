/* Trigon — interfaccia. I conti stanno in trigon-esatto.js. */
(function () {
  'use strict';
  const VERSIONE = ((document.currentScript.src || '').match(/\?v=(\d+)/) || [, 'dev'])[1];
  const T = window.Trigon, { LATI, ANG, opp, SIM, LETT } = T;
  const CAMPI = ['a', 'alpha', 'b', 'beta', 'c', 'gamma'];   // ordine sullo schermo
  const GIRO = ['a', 'b', 'c', 'alpha', 'beta', 'gamma'];    // ordine di «Avanti»
  const eLato = k => LATI.includes(k);
  const $ = id => document.getElementById(id);
  const el = (tag, attr = {}, ...figli) => {
    const x = document.createElement(tag);
    for (const [k, v] of Object.entries(attr)) k === 'html' ? (x.innerHTML = v) : v !== false && v != null && x.setAttribute(k, v);
    x.append(...figli);
    return x;
  };
  const tex = t => katex.renderToString(t, { throwOnError: false, output: 'html', minRuleThickness: .055, strict: false, trust: c => c.command === '\\htmlClass' });

  /* La grandezza dei caratteri scelta nel telefono. Nell'APK l'ingrandimento automatico è spento, perché
     gonfia le cifre e non gli spazi (la barra delle radici finiva sopra i numeri): qui si scala tutto insieme. */
  const SCALA = Math.min(1.5, Math.max(.85, +window.TrigonTelefono?.scala() || 1));
  document.documentElement.style.fontSize = 16 * SCALA + 'px';

  /* ---------- stato ---------- */
  const stato = { testi: {}, ordine: [], modo: 'radicali', scelto: 'a', sol: 0, scheda: 'misure', segno: null };
  let tolto = null;      // il dato che ha lasciato il posto al quarto: torna se il quarto viene cancellato
  let nota = '';         // messaggio passeggero
  let visto = {};        // ultimo calcolo

  try {
    const m = JSON.parse(localStorage.getItem('trigon') || '{}');
    for (const k of GIRO) if (typeof m.testi?.[k] === 'string' && m.testi[k]) stato.testi[k] = m.testi[k];
    stato.ordine = GIRO.filter(k => stato.testi[k]).sort((x, y) => (m.ordine || []).indexOf(x) - (m.ordine || []).indexOf(y));
    stato.provato = !!m.provato;
    if (m.modo === 'decimali') stato.modo = 'decimali';
  } catch (_) { /* memoria illeggibile: si parte vuoti */ }
  const salva = () => { try { localStorage.setItem('trigon', JSON.stringify({ testi: stato.testi, ordine: stato.ordine, modo: stato.modo, provato: stato.provato })); } catch (_) {} };

  function calcola() {
    const letti = {}, buoni = {};
    let motivo = '', rotto = false;
    for (const k of GIRO) {
      if (!stato.testi[k]) continue;
      const v = letti[k] = (eLato(k) ? T.leggiLato : T.leggiAngolo)(stato.testi[k]);
      if (v.rotto) {
        rotto = true;
        if (v.motivo) motivo = v.motivo;
        else if (k !== stato.scelto) motivo = `${LETT[k]} non è completo.`;
      } else buoni[k] = v;
    }
    const r = rotto ? { parziale: {} } : T.risolvi(buoni);
    if (r.errore) motivo = r.errore;
    if (stato.sol >= (r.soluzioni?.length || 1)) stato.sol = 0;
    const t = r.soluzioni?.[stato.sol];
    visto = {
      letti, r, t, motivo, misure: t && T.misure(t),
      decimali: LATI.some(k => letti[k]?.decimale)
    };
  }

  /* ---------- come si scrive un valore: [grande, piccolo] in LaTeX ---------- */
  function scriviLunghezza(v, typed) {
    const d = visto.decimali;
    const fin = v.e && !v.e.r.length && v.e.p.length <= 1 && (!v.e.p.length || v.e.p[0][0] === 1n) ? T.finito(v.e.p.length ? v.e.p[0][1] : T.q(0)) : null;
    const corto = fin !== null && (fin.split('.')[1] || '').length <= 4 ? fin.replace('.', '{,}') : null;
    const numero = corto ?? T.dec(v.n), segno = corto !== null ? '=' : '\\approx ';
    const forma = typed || (v.e && T.pulito(v.e, d) ? T.eTex(v.e, d) : null);
    if (!forma || forma === numero) return [forma ? numero : (corto !== null ? '' : '\\approx ') + numero, ''];
    return stato.modo === 'radicali' ? [forma, segno + numero] : [(corto !== null ? '' : '\\approx ') + numero, forma];
  }
  function scriviAngolo(v, typed) {
    const f = v.q && T.finito(v.q);
    const preciso = f && f.length <= 7;
    const g = (preciso ? f.replace('.', '{,}') : T.dec(v.n, 2)) + '^\\circ';
    if (v.q) {
      // in radianti quando la frazione di π è leggibile
      const r = T.q(v.q.n, v.q.d * 180n);
      if (r.d <= 24n) {
        const pi = (r.n === 1n ? '' : r.n) + '\\pi' + (r.d === 1n ? '' : '/' + r.d);
        return typed && typed.radianti ? [typed.tex, (preciso ? '=' : '\\approx ') + g] : [typed ? typed.tex : g, pi];
      }
      if (typed) return [typed.tex, /'/.test(typed.tex) || typed.radianti ? '\\approx ' + T.dec(v.n, 2) + '^\\circ' : preciso && v.q.d > 1n ? sessagesimali(v) : ''];
      if (preciso) return [g, v.q.d > 1n ? sessagesimali(v) : ''];
    }
    return ['\\approx ' + g, sessagesimali(v)];
  }
  function sessagesimali(v) {
    let s = Math.round(v.n * 3600);
    const g = Math.floor(s / 3600); s -= g * 3600;
    const p = Math.floor(s / 60); s -= p * 60;
    return `${g}^\\circ${p}'${s ? s + "''" : ''}`;
  }

  /* ---------- caselle ---------- */
  const caselle = {};
  for (const k of CAMPI) {
    const v = el('span', { class: 'valore' }, el('span', { class: 'primo' }), el('span', { class: 'secondo' }));
    const b = caselle[k] = el('button', { type: 'button', class: `casella ${eLato(k) ? 'lato' : 'ang'}-${k}` }, el('span', { class: 'nome' }, LETT[k]), v);
    b.addEventListener('click', () => scegli(k));
    $('caselle').append(b);
  }
  function disegnaCaselle() {
    for (const k of CAMPI) {
      const b = caselle[k], [primo, secondo] = b.querySelector('.valore').children;
      const testo = stato.testi[k], letto = visto.letti[k], scelto = stato.scelto === k;
      const trovato = visto.t?.[k] || (!testo && visto.r.parziale?.[k]);
      b.classList.toggle('scelta', scelto);
      b.classList.toggle('dato', !!testo);
      b.classList.toggle('ricavato', !testo && !!trovato);
      b.classList.toggle('vuota', !testo && !trovato);
      b.classList.toggle('rotto', !!letto?.rotto && !scelto);
      let su = '', giu = '';
      if (scelto && testo) {
        const formula = (eLato(k) || testo.includes('π')) && T.bozza(testo);
        if (formula) primo.innerHTML = tex(formula);
        else primo.replaceChildren(testo.replace(/-/g, '−'), el('span', { class: 'cursore' }));
        if (letto && !letto.rotto && /[√/()π′+−·]/.test(testo)) giu = eLato(k) ? (letto.tex === letto.scritto ? '' : `=${letto.tex}`) + '\\approx ' + T.dec(letto.n) : T.dec(letto.n, 2) + '^\\circ';
      } else {
        if (testo && letto.rotto) su = null;
        else if (testo) [su, giu] = eLato(k) ? scriviLunghezza(letto, letto.tex) : scriviAngolo(letto, letto);
        else if (trovato) [su, giu] = eLato(k) ? scriviLunghezza(trovato) : scriviAngolo(trovato);
        if (su === null) primo.textContent = testo;
        else primo.innerHTML = su ? tex(su) : '';
        if (scelto) primo.prepend(el('span', { class: 'cursore' }));
      }
      secondo.innerHTML = giu ? tex(giu) : '';
      const nome = (eLato(k) ? 'Lato ' : 'Angolo ') + LETT[k];
      b.setAttribute('aria-label', `${nome}: ${(letto?.tex !== letto?.scritto && eLato(k) && !letto.rotto ? testoLunghezza(letto) : testo) || (trovato ? parlato(k, trovato) : 'vuoto')}`);
      b.setAttribute('aria-pressed', scelto);
      const v = b.querySelector('.valore');
      primo.style.zoom = secondo.style.zoom = '';
      v.classList.remove('impila');
      // se fianco a fianco non ci stanno, il valore piccolo va sotto; solo dopo si rimpicciolisce
      if (v.scrollWidth > v.clientWidth + 1 && giu) {
        v.classList.add('impila');
        if (primo.offsetHeight + secondo.offsetHeight + 2 > v.clientHeight) v.classList.remove('impila');
      }
      if (v.scrollWidth > v.clientWidth + 1) {
        const z = Math.max(.5, (v.clientWidth - 12) / (v.classList.contains('impila') ? Math.max(primo.offsetWidth, secondo.offsetWidth) : primo.offsetWidth + secondo.offsetWidth)).toFixed(3);
        primo.style.zoom = secondo.style.zoom = z;
      }
    }
  }
  const parlato = (k, v) => eLato(k) ? testoLunghezza(v) : (f => f && f.length <= 7 ? f.replace('.', ',') : '≈ ' + T.dec(v.n, 2).replace('{,}', ','))(v.q && T.finito(v.q)) + '°';
  function testoLunghezza(v) {
    const d = T.dec(v.n).replace('{,}', ',');
    if (!(v.e && T.pulito(v.e, visto.decimali))) return '≈ ' + d;
    const t = T.eTesto(v.e, visto.decimali);
    return /^[\d,]+$/.test(t) ? t : `${t} (≈ ${d})`;
  }

  /* ---------- tastiera ---------- */
  const CANC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5h11v14H9l-6-7z"/><path d="M12 9.5l5 5m0-5l-5 5"/></svg>';
  const TASTI = {
    lato: ['7', '8', '9', '√', '/', '⌫', '4', '5', '6', '(', ')', '√2', '1', '2', '3', '+', '−', '√3', '0', ',', '·', 'avanti'],
    angolo: ['7', '8', '9', 'π', '/', '⌫', '4', '5', '6', '°', '′', '″', '1', '2', '3', '30°', '45°', '60°', '0', ',', '90°', 'avanti']
  };
  const DETTO = { '√': 'radice', '/': 'fratto', '⌫': 'Cancella', 'π': 'pi greco', '′': 'primi', '″': 'secondi', '°': 'gradi', '·': 'per', ',': 'virgola' };
  let tastieraDi = '';
  function disegnaTastiera() {
    const tipo = !stato.scelto ? '' : eLato(stato.scelto) ? 'lato' : 'angolo';
    $('tastiera').hidden = !tipo;
    $('risultati').hidden = !!tipo;
    if (!tipo) return;
    if (tastieraDi !== tipo) {
      tastieraDi = tipo;
      $('tastiera').replaceChildren(...TASTI[tipo].map(t => {
        const pronto = /^\d\d°$|^√\d/.test(t);
        const b = el('button', { type: 'button', 'aria-label': DETTO[t] || false, class: t === 'avanti' ? 'avanti' : pronto ? 'pronto' : /\d/.test(t) ? (t === '0' ? 'largo' : '') : 'op' });
        const formula = { '√': '\\sqrt{\\square}', '/': '\\frac{\\square}{\\square}', '√2': '\\sqrt2', '√3': '\\sqrt3' }[t];
        if (t === '⌫') b.innerHTML = CANC; else if (formula) b.innerHTML = tex(formula); else b.textContent = t;
        b.dataset.tasto = t;
        return b;
      }));
    }
    $('tastiera').querySelector('.avanti').textContent = visto.t ? 'Fatto' : 'Avanti';
  }
  let tenuto = 0;
  const ferma = () => { clearTimeout(tenuto); tenuto = 0; };
  $('tastiera').addEventListener('pointerdown', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    ev.preventDefault();
    // «Fatto» toglie la tastiera: se scattasse già qui, il clic che segue cadrebbe su ciò che compare sotto il dito
    if (b.dataset.tasto === 'avanti') return;
    premi(b.dataset.tasto);
    // tenendo premuto Cancella si svuota la casella
    if (b.dataset.tasto === '⌫') tenuto = setTimeout(() => { if (stato.scelto && stato.testi[stato.scelto]) scrivi(''); }, 550);
  });
  $('tastiera').addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (b && (ev.detail === 0 || b.dataset.tasto === 'avanti')) premi(b.dataset.tasto);
  });
  for (const x of ['pointerup', 'pointercancel', 'pointerleave']) $('tastiera').addEventListener(x, ferma);

  function premi(t) {
    const k = stato.scelto;
    if (!k) return;
    if (t === 'avanti') return avanti();
    const ora = stato.testi[k] || '';
    if (t === '⌫') return scrivi(ora.slice(0, -1));
    if (/^\d\d°$/.test(t)) return scrivi(t);
    if (ora.length + t.length > 18) return;
    if (t === ',' && /,\d*$/.test(ora)) return;
    scrivi(ora + (t === ',' && !/\d$/.test(ora) ? '0,' : t));
  }
  let fermo = 0;
  function scrivi(testo) {
    const k = stato.scelto;
    nota = '';
    if (testo) {
      if (!stato.testi[k]) {
        const altri = stato.ordine.filter(x => x !== k);
        const angoli = altri.filter(x => !eLato(x));
        const via = !eLato(k) && angoli.length === 2 ? angoli[0] : altri.length >= 3 ? altri[0] : null;
        if (via) {
          tolto = { per: k, k: via, testo: stato.testi[via] };
          delete stato.testi[via];
          stato.ordine = stato.ordine.filter(x => x !== via);
        }
        stato.ordine = [...stato.ordine.filter(x => x !== k), k];
      }
      stato.testi[k] = testo;
      if (tolto?.per === k) nota = `${LETT[tolto.k]} ha lasciato il posto a ${LETT[k]}: bastano tre dati.`;
    } else {
      delete stato.testi[k];
      stato.ordine = stato.ordine.filter(x => x !== k);
      if (tolto?.per === k) {
        stato.testi[tolto.k] = tolto.testo;
        stato.ordine.unshift(tolto.k);
        tolto = null;
      }
    }
    stato.sol = 0; stato.segno = null;
    salva(); aggiorna();
    caselle[k].classList.add('scrive');
    clearTimeout(fermo);
    fermo = setTimeout(() => caselle[k].classList.remove('scrive'), 500);
  }
  function avanti() {
    if (visto.t) return scegli(null);
    const i = GIRO.indexOf(stato.scelto);
    const libero = [...GIRO.slice(i + 1), ...GIRO.slice(0, i)].find(k => !stato.testi[k] && !visto.r.parziale?.[k]);
    scegli(libero || stato.scelto);
  }
  function scegli(k) {
    if (k !== stato.scelto) { tolto = null; nota = ''; }
    stato.scelto = k || (visto.t ? null : stato.scelto || 'a');
    if (stato.scelto) stato.segno = null;
    aggiorna();
  }
  document.addEventListener('keydown', ev => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const m = { Backspace: '⌫', '.': ',', '*': '·', '-': '−', ':': '/', r: '√', p: 'π', "'": '′', '"': '″' }[ev.key] || ev.key;
    if (ev.key === 'Escape') return void (visto.t && scegli(null));
    if (!stato.scelto) return;
    if (ev.key === 'Enter' && !ev.target.closest?.('header, .schede')) { ev.preventDefault(); return avanti(); }
    if (m === '⌫' || /^[\d,/√()+−·π°′″]$/.test(m)) { ev.preventDefault(); premi(m); }
  });

  /* ---------- misure e passaggi ---------- */
  function voce(id, che, v, area) {
    const [su, giu] = scriviLunghezza(v);
    const b = el(area ? 'div' : 'button', { class: 'misura', 'data-segno': area ? false : id, type: area ? false : 'button', 'aria-pressed': area ? false : String(stato.segno === id) },
      el('span', { class: 'che', html: che }),
      el('span', { class: 'quanto' }, el('span', { class: 'primo', html: tex(su) }), el('span', { class: 'secondo', html: giu ? tex(giu) : '' })));
    return b;
  }
  function disegnaRisultati() {
    if (!visto.t || stato.scelto) return;
    for (const b of document.querySelectorAll('[data-scheda]')) {
      const si = b.dataset.scheda === stato.scheda;
      b.setAttribute('aria-selected', si);
      $(b.dataset.scheda).hidden = !si;
    }
    const m = visto.misure, dove = $(stato.scheda), su = dove.scrollTop;
    if (stato.scheda === 'misure') {
      const tre = (titolo, p) => el('div', { class: 'gruppo tre' }, el('h2', {}, titolo), ...LATI.map(x => voce(p + x, `su ${tex(x)}`, m[p + x])));
      dove.replaceChildren(
        el('div', { class: 'gruppo due' }, voce('area', 'Area', m.area, true), voce('perimetro', 'Perimetro', m.perimetro, true),
          voce('R', `Raggio circoscritto ${tex('R')}`, m.R), voce('r', `Raggio inscritto ${tex('r')}`, m.r)),
        tre('Altezze', 'h'), tre('Mediane', 'm'), tre('Bisettrici', 'b'));
      for (const x of dove.querySelectorAll('.quanto')) stringi(x);
    } else {
      dove.replaceChildren(...visto.t.passi.map(p => el('div', { class: 'passo' }, el('h2', {}, p.t),
        ...p.m.map(r => el('div', { class: 'riga', html: `<span>${tex('\\displaystyle ' + r)}</span>` })), ...(p.n ? [el('p', {}, p.n)] : []))));
      for (const x of dove.querySelectorAll('.riga')) stringi(x);
    }
    dove.scrollTop = su;
  }
  function stringi(x) {
    x.style.zoom = '';
    const z = x.clientWidth / x.scrollWidth;
    if (z < .995) for (const f of x.children) f.style.zoom = Math.max(.45, z * .98).toFixed(3);
  }
  $('misure').addEventListener('click', ev => {
    const s = ev.target.closest('[data-segno]')?.dataset.segno;
    if (!s) return;
    stato.segno = stato.segno === s ? null : s;
    if (!stato.provato) { stato.provato = true; salva(); $('avviso').textContent = ''; }
    for (const b of $('misure').querySelectorAll('[data-segno]')) b.setAttribute('aria-pressed', b.dataset.segno === stato.segno);
    figura();
  });
  document.querySelector('.schede').addEventListener('click', ev => {
    const s = ev.target.closest('[data-scheda]')?.dataset.scheda;
    if (s) { stato.scheda = s; disegnaRisultati(); $(s).scrollTop = 0; }
  });
  $('copia').addEventListener('click', async () => {
    const { t, misure: m } = visto;
    const righe = [...LATI.map(k => `${k} = ${testoLunghezza(t[k])}`), ...ANG.map(k => `${LETT[k]} = ${parlato(k, t[k])}`),
      `Area = ${testoLunghezza(m.area)}`, `Perimetro = ${testoLunghezza(m.perimetro)}`, `R = ${testoLunghezza(m.R)}`, `r = ${testoLunghezza(m.r)}`,
      ...LATI.map(k => `Altezza su ${k} = ${testoLunghezza(m['h' + k])}`)].map(r => r.replace('= ≈', '≈'));
    let fatto = true;
    try { await navigator.clipboard.writeText(righe.join('\n')); }
    catch (_) {
      const a = el('textarea', { style: 'position:fixed;opacity:0' });
      a.value = righe.join('\n'); document.body.append(a); a.select();
      fatto = document.execCommand('copy'); a.remove();
    }
    $('copia').textContent = fatto ? 'Valori copiati' : 'Copia non riuscita';
    setTimeout(() => { $('copia').textContent = 'Copia i valori'; }, 1600);
  });

  /* ---------- figura ---------- */
  const SVG = 'http://www.w3.org/2000/svg';
  const COL = { a: 'var(--rosso)', b: 'var(--verde)', c: 'var(--blu)', alpha: 'var(--rosso)', beta: 'var(--verde)', gamma: 'var(--blu)' };
  const VERT = { alpha: 'A', beta: 'B', gamma: 'C' };
  const ESTREMI = { a: ['B', 'C'], b: ['A', 'C'], c: ['A', 'B'] };
  const pu = (x, y) => ({ x, y });
  const piu = (p, v, k = 1) => pu(p.x + v.x * k, p.y + v.y * k);
  const meno = (p, r) => pu(p.x - r.x, p.y - r.y);
  const lung = v => Math.hypot(v.x, v.y);
  const uno = v => { const l = lung(v) || 1; return pu(v.x / l, v.y / l); };
  const medio = (p, r) => pu((p.x + r.x) / 2, (p.y + r.y) / 2);

  /** Vertici con c in basso, A a sinistra; le y crescono verso il basso. */
  function vertici(t) {
    const g = t.alpha.n * Math.PI / 180;
    return { A: pu(0, 0), B: pu(t.c.n, 0), C: pu(t.b.n * Math.cos(g), -t.b.n * Math.sin(g)) };
  }
  function forma(alpha, beta) {
    const s = x => Math.sin(x * Math.PI / 180), n = x => ({ n: x });
    return { a: n(s(alpha)), b: n(s(beta)), c: n(s(alpha + beta)), alpha: n(alpha), beta: n(beta), gamma: n(180 - alpha - beta) };
  }
  function triangoloDaDisegnare() {
    if (visto.t) return visto.t;
    const v = { ...visto.letti, ...(visto.r.parziale || {}) };
    if (!visto.motivo && v.alpha?.n && v.beta?.n && v.gamma?.n) return forma(v.alpha.n, v.beta.n);
    return forma(56, 48);
  }
  /** L'altra soluzione, appoggiata sul lato e sull'angolo che le due hanno in comune. */
  function sagoma(P) {
    const due = visto.r.soluzioni;
    if (!due || due.length < 2) return null;
    const altro = vertici(due[1 - stato.sol]);
    const X = ANG.find(k => stato.testi[k]), x = opp[X], y = LATI.find(k => k !== x && stato.testi[k]);
    const [V, W] = [VERT[X], ESTREMI[y].find(k => k !== VERT[X])];
    const d1 = uno(meno(altro[W], altro[V])), d2 = uno(meno(P[W], P[V]));
    const co = d1.x * d2.x + d1.y * d2.y, si = d1.x * d2.y - d1.y * d2.x;
    const f = p => { const q = meno(p, altro[V]); return pu(P[V].x + q.x * co - q.y * si, P[V].y + q.x * si + q.y * co); };
    return { A: f(altro.A), B: f(altro.B), C: f(altro.C) };
  }
  /** La misura toccata nell'elenco: segmenti, cerchi e ritocchi da disegnare sopra. */
  function segno(P, t) {
    const s = stato.segno;
    if (!s || !visto.t) return null;
    const { A, B, C } = P, area2 = Math.abs((B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y));
    if (s === 'r') {
      const p = t.a.n + t.b.n + t.c.n;
      return { cerchio: pu((t.a.n * A.x + t.b.n * B.x + t.c.n * C.x) / p, (t.a.n * A.y + t.b.n * B.y + t.c.n * C.y) / p), raggio: area2 / p };
    }
    if (s === 'R') {
      const R = visto.misure.R.n, y = R * Math.cos(t.gamma.n * Math.PI / 180);
      return { cerchio: pu(t.c.n / 2, -y), raggio: R };
    }
    const x = s[1], [p, r] = ESTREMI[x], V = P[VERT[opp[x]]], d = meno(P[r], P[p]);
    let k = .5;
    if (s[0] === 'h') k = ((V.x - P[p].x) * d.x + (V.y - P[p].y) * d.y) / (d.x * d.x + d.y * d.y);
    if (s[0] === 'b') { const l1 = lung(meno(V, P[p])), l2 = lung(meno(V, P[r])); k = l1 / (l1 + l2); }
    const piede = piu(P[p], d, k);
    const m = { da: V, a: piede, altezza: s[0] === 'h', verso: d };
    if (k < -1e-9 || k > 1 + 1e-9) m.prolunga = [k < 0 ? P[p] : P[r], piede];
    return m;
  }

  let ora = null, anima = 0;
  function figura(subito) {
    const t = triangoloDaDisegnare(), P = vertici(t), S = sagoma(P), G = segno(P, t);
    const W = $('figura').clientWidth, H = $('figura').clientHeight;
    if (!W || !H) return;
    const punti = [P.A, P.B, P.C, ...(S ? [S.A, S.B, S.C] : [])];
    if (G?.cerchio) punti.push(piu(G.cerchio, pu(1, 1), G.raggio), piu(G.cerchio, pu(-1, -1), G.raggio));
    if (G?.a) punti.push(G.a);
    const xs = punti.map(p => p.x), ys = punti.map(p => p.y);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let su = S ? 64 : 40;
    const giu = $('avviso').textContent ? $('avviso').offsetHeight + 40 : 36, lat = 38;
    const scala = () => Math.min((W - 2 * lat) / (x1 - x0 || 1), Math.max(40, H - su - giu) / (y1 - y0 || 1));
    let k = scala(), ox = W / 2 - k * (x0 + x1) / 2;
    const alto = () => su + (H - su - giu) / 2 - k * (y0 + y1) / 2;
    // la lettera in cima non deve finire sul nome del triangolo: la figura si sposta a destra, o se non c'è posto più in basso
    const tipo = $('tipo'), fine = tipo.offsetLeft + tipo.offsetWidth + 24, sotto = tipo.offsetTop + tipo.offsetHeight + 34;
    const manca = fine - (ox + k * P.C.x);
    if (tipo.textContent && manca > 0 && alto() + k * P.C.y < sotto) {
      if (ox + k * x1 + manca <= W - lat) ox += manca;
      else { su = Math.max(su, sotto); k = scala(); ox = W / 2 - k * (x0 + x1) / 2; }
    }
    const oy = alto();
    const f = p => pu(ox + k * p.x, oy + k * p.y);
    const scena = {
      P: { A: f(P.A), B: f(P.B), C: f(P.C) }, S: S && { A: f(S.A), B: f(S.B), C: f(S.C) },
      G: G && (G.cerchio ? { cerchio: f(G.cerchio), raggio: G.raggio * k } : { ...G, da: f(G.da), a: f(G.a), prolunga: G.prolunga?.map(f) }), t, W, H
    };
    cancelAnimationFrame(anima);
    const fermo = subito || !ora || matchMedia('(prefers-reduced-motion: reduce)').matches ||
      ['A', 'B', 'C'].every(v => lung(meno(ora[v], scena.P[v])) < 1);
    if (fermo) { ora = scena.P; return dipingi(scena, scena.P, true); }
    const da = ora, t0 = performance.now();
    const giro = adesso => {
      const u = Math.min(1, (adesso - t0) / 260), e = 1 - (1 - u) ** 3;
      ora = {};
      for (const v of ['A', 'B', 'C']) ora[v] = pu(da[v].x + (scena.P[v].x - da[v].x) * e, da[v].y + (scena.P[v].y - da[v].y) * e);
      dipingi(scena, ora, u === 1);
      if (u < 1) anima = requestAnimationFrame(giro);
    };
    anima = requestAnimationFrame(giro);
  }

  function dipingi({ S, G, t, W, H }, P, finita) {
    const n = (tag, a) => { const x = document.createElementNS(SVG, tag); for (const k in a) x.setAttribute(k, a[k]); return x; };
    const linea = (p, r, a) => n('line', { x1: p.x, y1: p.y, x2: r.x, y2: r.y, 'stroke-linecap': 'round', ...a });
    const out = [], centro = pu((P.A.x + P.B.x + P.C.x) / 3, (P.A.y + P.B.y + P.C.y) / 3);
    const noto = k => visto.t || visto.letti[k]?.n || visto.r.parziale?.[k];
    const scelto = stato.scelto, spento = visto.motivo ? .35 : 1;

    if (S && finita) out.push(n('path', { d: `M${S.A.x} ${S.A.y}L${S.B.x} ${S.B.y}L${S.C.x} ${S.C.y}Z`, fill: 'none', stroke: 'var(--grafite)', 'stroke-width': 1.5, 'stroke-dasharray': '5 6', opacity: .7 }));

    // angoli
    for (const k of ANG) {
      const V = P[VERT[k]], [q, r] = ['A', 'B', 'C'].filter(v => v !== VERT[k]).map(v => P[v]);
      const d1 = uno(meno(q, V)), d2 = uno(meno(r, V));
      const corto = Math.min(lung(meno(q, V)), lung(meno(r, V)));
      const R = Math.min(scelto === k ? 34 : 28, corto * .42);
      const p1 = piu(V, d1, R), p2 = piu(V, d2, R);
      const retto = Math.abs(t[k].n - 90) < 1e-7 && noto(k);
      const giro = d1.x * d2.y - d1.y * d2.x > 0 ? 1 : 0;
      const d = retto ? `M${V.x} ${V.y}L${p1.x} ${p1.y}L${p1.x + d2.x * R} ${p1.y + d2.y * R}L${p2.x} ${p2.y}Z`
        : `M${V.x} ${V.y}L${p1.x} ${p1.y}A${R} ${R} 0 0 ${giro} ${p2.x} ${p2.y}Z`;
      out.push(n('path', { d, fill: COL[k], opacity: (scelto === k ? .5 : noto(k) ? .28 : .12) * spento }));
    }
    // lati
    for (const k of LATI) {
      const [p, r] = ESTREMI[k].map(v => P[v]);
      out.push(linea(p, r, { stroke: COL[k], 'stroke-width': scelto === k ? 7 : 4, opacity: (noto(k) || scelto === k ? 1 : .38) * spento }));
    }
    // misura scelta nell'elenco
    if (G && finita) {
      const stile = { stroke: 'var(--inchiostro)', 'stroke-width': 2.5 };
      if (G.cerchio) {
        out.push(n('circle', { cx: G.cerchio.x, cy: G.cerchio.y, r: G.raggio, fill: 'none', ...stile, 'stroke-width': 2 }));
        out.push(n('circle', { cx: G.cerchio.x, cy: G.cerchio.y, r: 3.5, fill: 'var(--inchiostro)' }));
        out.push(linea(G.cerchio, stato.segno === 'R' ? P.C : pu(G.cerchio.x, P.A.y), { ...stile, 'stroke-dasharray': '4 5', 'stroke-width': 2 }));
      } else {
        if (G.prolunga) out.push(linea(...G.prolunga, { stroke: 'var(--grafite)', 'stroke-width': 1.5, 'stroke-dasharray': '4 5' }));
        out.push(linea(G.da, G.a, stile));
        const h = lung(meno(G.da, G.a));
        if (G.altezza && h > 24) {
          const u = uno(meno(G.da, G.a)), w0 = uno(G.verso), verso = meno(centro, G.a);
          const w = verso.x * w0.x + verso.y * w0.y < 0 ? pu(-w0.x, -w0.y) : w0, q = 10;
          out.push(n('path', { d: `M${G.a.x + w.x * q} ${G.a.y + w.y * q}l${u.x * q} ${u.y * q}l${-w.x * q} ${-w.y * q}`, fill: 'none', stroke: 'var(--inchiostro)', 'stroke-width': 1.5 }));
        }
      }
    }
    // lettere: fuori dalla figura, e mai una sopra l'altra
    const voci = [];
    for (const k of LATI) {
      const [p, r] = ESTREMI[k].map(v => P[v]), m = medio(p, r), d = uno(meno(r, p));
      let nrm = pu(-d.y, d.x);
      const V = P[VERT[opp[k]]];
      if ((V.x - m.x) * nrm.x + (V.y - m.y) * nrm.y > 0) nrm = pu(-nrm.x, -nrm.y);
      voci.push({ k, p: piu(m, nrm, 20) });
    }
    for (const k of ANG) {
      const V = P[VERT[k]], [q, r] = ['A', 'B', 'C'].filter(v => v !== VERT[k]).map(v => P[v]);
      const b = uno(piu(uno(meno(q, V)), uno(meno(r, V))));
      voci.push({ k, p: piu(V, b, -20) });
    }
    for (let giri = 0; giri < 12; giri++) for (const x of voci) for (const y of voci) if (x !== y) {
      const d = meno(y.p, x.p), l = lung(d);
      if (l < 25) { const u = l > .1 ? uno(d) : pu(1, 0), s = (25 - l) / 2; x.p = piu(x.p, u, -s); y.p = piu(y.p, u, s); }
    }
    for (const v of voci) {
      const x = Math.max(12, Math.min(W - 12, v.p.x)), y = Math.max(12, Math.min(H - 12, v.p.y));
      const g = n('g', { opacity: spento });
      const tx = n('text', { x, y, fill: COL[v.k], 'font-size': (scelto === v.k ? 27 : 23) * Math.sqrt(SCALA) });
      tx.textContent = LETT[v.k];
      const c = n('circle', { cx: x, cy: y, r: 23, class: 'tocco', 'data-campo': v.k });
      g.append(tx, c); out.push(g);
    }
    $('disegno').replaceChildren(...out);
  }
  $('disegno').addEventListener('click', ev => {
    const k = ev.target.dataset?.campo;
    if (k) scegli(k); else if (visto.t && stato.scelto) scegli(null);
  });

  /* ---------- tutto insieme ---------- */
  function aggiorna(subito) {
    calcola();
    if (!visto.t && !stato.scelto) stato.scelto = 'a';
    for (const b of $('modo').children) b.setAttribute('aria-pressed', b.dataset.modo === stato.modo);
    const due = visto.r.soluzioni?.length === 2;
    $('scelta').hidden = !due;
    for (const b of $('scelta').children) b.setAttribute('aria-pressed', +b.dataset.sol === stato.sol);
    $('tipo').textContent = visto.t ? T.tipo(visto.t) : '';
    const n = Object.keys(stato.testi).length, conLato = LATI.some(k => stato.testi[k]);
    $('avviso').textContent = visto.motivo || nota || (due ? `Due triangoli hanno questi dati: questo è il ${stato.sol + 1}.` : visto.t ? '' :
      n === 0 ? 'Scrivi tre dati, almeno uno è un lato.' : n === 2 && !conLato ? 'La forma è decisa: manca un lato per la grandezza.' : '')
      || (visto.t && !stato.scelto && !stato.segno && !stato.provato ? 'Tocca un raggio o un’altezza per vederli qui.' : '');
    $('avviso').classList.toggle('errore', !!visto.motivo);
    disegnaCaselle(); disegnaTastiera(); disegnaRisultati(); figura(subito === true);
  }
  $('modo').addEventListener('click', ev => { const m = ev.target.dataset.modo; if (m) { stato.modo = m; salva(); aggiorna(); } });
  $('scelta').addEventListener('click', ev => { const s = ev.target.dataset.sol; if (s) { stato.sol = +s; aggiorna(); } });
  $('svuota').addEventListener('click', () => {
    Object.assign(stato, { testi: {}, ordine: [], scelto: 'a', sol: 0, segno: null });
    tolto = null; nota = ''; salva(); aggiorna();
  });
  /* tema: quello del telefono finché non si tocca il pulsante */
  const LUNA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/></svg>';
  const SOLE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>';
  const html = document.documentElement, notte = matchMedia('(prefers-color-scheme: dark)');
  function vesti(t) {
    html.dataset.tema = t;
    $('tema').innerHTML = t === 'scuro' ? SOLE : LUNA;
    $('tema').setAttribute('aria-label', t === 'scuro' ? 'Passa al tema chiaro' : 'Passa al tema scuro');
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(html).getPropertyValue('--carta').trim();
  }
  $('tema').addEventListener('click', () => {
    const t = html.dataset.tema === 'scuro' ? 'chiaro' : 'scuro';
    // se coincide con quello del telefono si torna a seguirlo
    try { t === (notte.matches ? 'scuro' : 'chiaro') ? localStorage.removeItem('trigon-tema') : localStorage.setItem('trigon-tema', t); } catch (_) {}
    vesti(t);
  });
  notte.addEventListener('change', () => { let t = null; try { t = localStorage.getItem('trigon-tema'); } catch (_) {} if (!t) vesti(notte.matches ? 'scuro' : 'chiaro'); });
  vesti(html.dataset.tema);

  /** Tasto indietro dell'APK: true se qui c'era qualcosa da chiudere. */
  window.__indietro = () => {
    if (visto.t && stato.scelto) { scegli(null); return true; }
    if (stato.segno) { stato.segno = null; aggiorna(); return true; }
    return false;
  };

  $('versione').textContent = VERSIONE === 'dev' ? 'dev' : 'v' + VERSIONE;
  calcola();
  if (visto.t) stato.scelto = null;
  aggiorna(true);
  new ResizeObserver(() => { disegnaCaselle(); disegnaRisultati(); figura(true); }).observe($('figura'));
  document.fonts?.ready.then(() => aggiorna(true));
})();
