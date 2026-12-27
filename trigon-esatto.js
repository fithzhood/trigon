/* Trigon — aritmetica esatta e risoluzione dei triangoli.
 *
 * Tre strati:
 *   Q  frazioni di BigInt
 *   S  somme di radicali  q1·√n1 + q2·√n2 + …   (n senza fattori quadrati)
 *   E  valori mostrabili  S ± √(S) ± …          (per i radicali doppi che non si sciolgono)
 *
 * Ogni operazione che uscirebbe da questi insiemi lancia Inesatto: chi chiama la
 * raccoglie con prova() e resta il solo valore decimale. Il conto decimale corre
 * sempre in parallelo, e un valore esatto che non gli corrisponde viene scartato.
 */
(function (radice) {
  'use strict';

  class Inesatto extends Error {}
  const no = () => { throw new Inesatto('fuori dai radicali'); };
  const prova = f => { try { return f(); } catch (e) { if (e instanceof Inesatto) return null; throw e; } };

  /* ---------- frazioni ---------- */
  const TETTO = 10n ** 60n;
  const abs = x => (x < 0n ? -x : x);
  const mcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const q = (n, d = 1n) => {
    n = BigInt(n); d = BigInt(d);
    if (d === 0n) no();
    if (d < 0n) { n = -n; d = -d; }
    const g = mcd(n, d) || 1n;
    n /= g; d /= g;
    if (abs(n) > TETTO || d > TETTO) no();
    return { n, d };
  };
  const Q0 = q(0), Q1 = q(1);
  const qPiu = (a, b) => q(a.n * b.d + b.n * a.d, a.d * b.d);
  const qPer = (a, b) => q(a.n * b.n, a.d * b.d);
  const qDiv = (a, b) => q(a.n * b.d, a.d * b.n);
  const qNeg = a => ({ n: -a.n, d: a.d });
  const qNum = a => {
    // BigInt molto lunghi: si accorciano insieme prima di passare ai double
    let { n, d } = a;
    const l = Math.max(abs(n).toString().length, d.toString().length);
    if (l > 300) { const t = 10n ** BigInt(l - 300); n /= t; d /= t; }
    return Number(n) / Number(d);
  };
  const qUg = (a, b) => a.n === b.n && a.d === b.d;

  /* ---------- quadrati e radicandi ---------- */
  function isqrt(n) {
    if (n < 2n) return n;
    let x = BigInt(Math.floor(Math.sqrt(Number(n))));
    for (;;) { const y = (x + n / x) >> 1n; if (abs(y - x) <= 1n) { x = y; break; } x = y; }
    while (x * x > n) x--;
    while ((x + 1n) * (x + 1n) <= n) x++;
    return x;
  }
  /** N = k²·m con m senza fattori quadrati. */
  function scomponi(N) {
    if (N < 0n) no();
    if (N === 0n) return [0n, 1n];
    const r = isqrt(N);
    if (r * r === N) return [r, 1n];
    if (N > 9007199254740991n) no();
    let resto = Number(N), k = 1, m = 1;
    for (let p = 2; p * p * p <= resto; p += p === 2 ? 1 : 2) {
      let e = 0;
      while (resto % p === 0) { resto /= p; e++; }
      if (e) { k *= p ** (e >> 1); if (e & 1) m *= p; }
    }
    // nel resto ci sono al massimo due primi: o è un quadrato, o non ne contiene
    const s = Math.round(Math.sqrt(resto));
    if (s * s === resto) k *= s; else m *= resto;
    return [BigInt(k), BigInt(m)];
  }

  /* ---------- somme di radicali: array di [n, frazione], n crescente ---------- */
  const s = (...t) => sRiduci(t);
  function sRiduci(t) {
    const mappa = new Map();
    for (const [n, c] of t) mappa.set(n, mappa.has(n) ? qPiu(mappa.get(n), c) : c);
    const out = [...mappa].filter(([, c]) => c.n !== 0n).sort((a, b) => (a[0] < b[0] ? -1 : 1));
    if (out.length > 12) no();
    return out;
  }
  const S0 = [], S1 = [[1n, Q1]];
  const sQ = x => (x.n === 0n ? S0 : [[1n, x]]);
  const sI = (n, d = 1) => sQ(q(n, d));
  const sPiu = (a, b) => sRiduci([...a, ...b]);
  const sNeg = a => a.map(([n, c]) => [n, qNeg(c)]);
  const sMeno = (a, b) => sPiu(a, sNeg(b));
  function sPer(a, b) {
    const t = [];
    for (const [m, x] of a) for (const [n, y] of b) {
      const g = mcd(m, n);
      t.push([(m / g) * (n / g), qPer(qPer(x, y), q(g))]);
    }
    return sRiduci(t);
  }
  const sNum = a => a.reduce((t, [n, c]) => t + qNum(c) * Math.sqrt(Number(n)), 0);
  const sUg = (a, b) => sMeno(a, b).length === 0;
  const sRaz = a => (a.length === 0 ? Q0 : a.length === 1 && a[0][0] === 1n ? a[0][1] : null);

  /** Interi coprimi fra loro di cui ogni radicando è un prodotto. */
  function generatori(a) {
    let base = [];
    const aggiungi = n => {
      if (n === 1n) return;
      for (let i = 0; i < base.length; i++) {
        const g = mcd(base[i], n);
        if (g > 1n) {
          const b = base[i];
          base.splice(i, 1);
          [g, b / g, n / g].forEach(aggiungi);
          return;
        }
      }
      base.push(n);
    };
    a.forEach(([n]) => aggiungi(n));
    return base;
  }
  /** a = u + v·√g */
  function spezza(a, g) {
    const u = [], v = [];
    for (const [n, c] of a) (n % g === 0n ? v.push([n / g, c]) : u.push([n, c]));
    return [sRiduci(u), sRiduci(v)];
  }
  function sInv(a) {
    if (!a.length) no();
    if (a.length === 1) return [[a[0][0], qDiv(Q1, qPer(a[0][1], q(a[0][0])))]];
    const g = generatori(a)[0];
    const [u, v] = spezza(a, g);
    const con = sPiu(u, sNeg(sPer(v, [[g, Q1]])));
    return sPer(con, sInv(sPer(a, con)));
  }
  const sDiv = (a, b) => sPer(a, sInv(b));

  function qRad(x) {
    const [k, m] = scomponi(x.n * x.d);
    return k === 0n ? S0 : [[m, q(k, x.d)]];
  }
  /** Radice quadrata dentro lo stesso insieme, o null se resta un radicale doppio. */
  function sRad(a, prof = 0) {
    if (!a.length) return S0;
    if (sNum(a) < 0) no();
    const r = sRaz(a);
    if (r) return qRad(r);
    if (prof > 2) return null;
    // √(u + v√g) = √((u+t)/2) ± √((u−t)/2)  quando  t = √(u² − v²g)  esiste
    for (const g of generatori(a)) {
      const [u, v] = spezza(a, g);
      if (!u.length) continue;
      const d = sMeno(sPer(u, u), sPer(sPer(v, v), sI(g)));
      if (sNum(d) < -1e-12) continue;
      const t = prova(() => sRad(d, prof + 1));
      if (!t) continue;
      const mezzo = sI(1, 2);
      const x = prova(() => sRad(sPer(sPiu(u, t), mezzo), prof + 1));
      const y = prova(() => sRad(sPer(sMeno(u, t), mezzo), prof + 1));
      if (!x || !y) continue;
      for (const z of [sPiu(x, y), sMeno(x, y)])
        if (sNum(z) > 0 && sUg(sPer(z, z), a)) return z;
    }
    return null;
  }

  /* ---------- valori: p + Σ k·√r ---------- */
  const e = (p, r = []) => ({ p, r });
  const eS = p => e(p);
  const eI = (n, d = 1) => e(sI(n, d));
  const eNum = x => sNum(x.p) + x.r.reduce((t, { k, r }) => t + k * Math.sqrt(sNum(r)), 0);
  const eRad = a => { const t = sRad(a); return t ? e(t) : e(S0, [{ k: 1, r: a }]); };
  const eNeg = x => e(sNeg(x.p), x.r.map(t => ({ k: -t.k, r: t.r })));
  function ePiu(x, y) {
    let p = sPiu(x.p, y.p);
    const r = [];
    for (const t of [...x.r, ...y.r]) {
      const i = r.findIndex(z => sUg(z.r, t.r));
      if (i < 0) { r.push(t); continue; }
      if (r[i].k !== t.k) { r.splice(i, 1); continue; }
      r[i] = { k: t.k, r: sPer(t.r, sI(4)) };
    }
    if (r.length > 2) no();
    return e(p, r);
  }
  const eMeno = (x, y) => ePiu(x, eNeg(y));
  function ePer(x, y) {
    let out = eS(sPer(x.p, y.p));
    const misto = (p, t) => {
      if (!p.length) return;
      const v = eRad(sPer(sPer(p, p), t.r));
      out = ePiu(out, sNum(p) * t.k < 0 ? eNeg(v) : v);
    };
    y.r.forEach(t => misto(x.p, t));
    x.r.forEach(t => misto(y.p, t));
    for (const a of x.r) for (const b of y.r) {
      const v = eRad(sPer(a.r, b.r));
      out = ePiu(out, a.k * b.k < 0 ? eNeg(v) : v);
    }
    return out;
  }
  function eInv(x) {
    if (!x.r.length) return eS(sInv(x.p));
    if (x.p.length || x.r.length > 1) no();
    const v = eRad(sInv(x.r[0].r));
    return x.r[0].k < 0 ? eNeg(v) : v;
  }
  const eDiv = (x, y) => ePer(x, eInv(y));
  /** Il quadrato, quando è una somma di radicali. */
  function eQuad(x) {
    if (!x.r.length) return sPer(x.p, x.p);
    if (x.p.length || x.r.length > 1) no();
    return x.r[0].r;
  }
  const eZero = x => !x.p.length && !x.r.length;
  const eUg = (x, y) => Math.sign(eNum(x)) === Math.sign(eNum(y)) && sUg(eQuad(x), eQuad(y));

  /* ---------- seno e coseno esatti di un angolo in gradi ---------- */
  function cosE(g, prof = 0) {
    if (qNum(g) > 90) return eNeg(cosE(qPiu(q(180), qNeg(g)), prof));
    if (g.d === 1n) {
      switch (g.n) {
        case 0n: return eI(1);
        case 30n: return eS([[3n, q(1, 2)]]);
        case 36n: return eS(s([1n, q(1, 4)], [5n, q(1, 4)]));
        case 45n: return eS([[2n, q(1, 2)]]);
        case 60n: return eI(1, 2);
        case 72n: return eS(s([1n, q(-1, 4)], [5n, q(1, 4)]));
        case 90n: return eS(S0);
      }
    }
    if (prof > 1) no();
    // bisezione: cos² g = (1 + cos 2g) / 2
    const doppio = cosE(qPer(g, q(2)), prof + 1);
    if (doppio.r.length) no();
    return eRad(sPer(sPiu(S1, doppio.p), sI(1, 2)));
  }
  const sinE = g => cosE(qNum(g) > 90 ? qPiu(g, q(-90)) : qPiu(q(90), qNeg(g)));

  /** L'angolo "bello" che vale gradi, se ce n'è uno abbastanza vicino da meritare la verifica. */
  function candidato(gradi) {
    for (const passo of [q(15, 2), q(18)]) {
      const k = Math.round(gradi / qNum(passo));
      const c = qPer(passo, q(k));
      if (k > 0 && Math.abs(qNum(c) - gradi) < 1e-6) return c;
    }
    return null;
  }

  /* ---------- scrittura ---------- */
  const virgola = x => x.replace('.', '{,}');
  /** Decimale finito (al massimo sei cifre dopo la virgola) come stringa, o null. */
  function finito(x) {
    let d = x.d, c = 0;
    while (d % 10n === 0n) { d /= 10n; c++; }
    let due = 0, cinque = 0;
    while (d % 2n === 0n) { d /= 2n; due++; }
    while (d % 5n === 0n) { d /= 5n; cinque++; }
    if (d !== 1n) return null;
    c += Math.max(due, cinque);
    if (c > 6) return null;
    const t = (abs(x.n) * 10n ** BigInt(c) / x.d).toString().padStart(c + 1, '0');
    return (x.n < 0n ? '-' : '') + (c ? t.slice(0, -c) + '.' + t.slice(-c) : t);
  }

  /** Due uscite dallo stesso albero: LaTeX per lo schermo, testo semplice per misurare e copiare. */
  const TEX = {
    rad: x => `\\sqrt{${x}}`, fraz: (a, b) => `\\frac{${a}}{${b}}`,
    tonde: x => `\\left(${x}\\right)`, dec: virgola
  };
  const TESTO = {
    rad: x => (/^\d+$/.test(x) ? '√' + x : `√(${x})`), fraz: (a, b) => (/[+−]/.test(a.replace(/\(.*\)/, '')) ? `(${a})/${b}` : `${a}/${b}`),
    tonde: x => `(${x})`, dec: x => x.replace('.', ',')
  };
  const mostra = (z, f) => (f === TEX ? z : z.replace(/-/g, '−'));

  function sScrivi(a, f, decimali) {
    if (!a.length) return '0';
    const den = a.reduce((d, [, c]) => (d * c.d) / mcd(d, c.d), 1n);
    let t = a.map(([n, c]) => [n, (c.n * den) / c.d]);
    if (t.length === 1) {
      const [n, k] = t[0];
      if (decimali && den > 1n) {
        const x = finito(q(k, den));
        if (x) return mostra(f.dec(x) + (n > 1n ? f.rad(String(n)) : ''), f);
      }
    } else {
      if (t[0][0] !== 1n && t.length === 2) t.reverse();
      if (t[0][1] < 0n) t = [...t.filter(x => x[1] > 0n), ...t.filter(x => x[1] < 0n)];
    }
    let g = 1n;
    if (den > 1n && t.length > 1) {
      g = t.reduce((x, y) => mcd(x, y[1]), 0n);
      t = t.map(([n, k]) => [n, k / g]);
    }
    const meno = t.length === 1 && t[0][1] < 0n;
    if (meno) t = [[t[0][0], -t[0][1]]];
    let su = t.map(([n, k], i) => {
      const seg = k < 0n ? '-' : i ? '+' : '';
      const m = abs(k);
      return seg + (n === 1n ? m : (m === 1n ? '' : m) + f.rad(String(n)));
    }).join('');
    if (g > 1n) su = g + f.tonde(su);
    return mostra((meno ? '-' : '') + (den > 1n ? f.fraz(mostra(su, f), den) : su), f);
  }
  /** √r con i fattori quadrati portati fuori. */
  function radScrivi(r, f) {
    const den = r.reduce((d, [, c]) => (d * c.d) / mcd(d, c.d), 1n);
    const g = r.reduce((x, [, c]) => mcd(x, (c.n * den) / c.d), 0n);
    const [k, m] = scomponi(g * den);
    const dentro = r.map(([n, c]) => [n, q(((c.n * den) / c.d / g) * m)]);
    const fr = q(k, den);
    const rad = f.rad(sScrivi(dentro, f));
    const su = (fr.n === 1n ? '' : fr.n) + rad;
    return fr.d === 1n ? su : f.fraz(su, fr.d);
  }
  function eScrivi(x, f, decimali) {
    let out = x.p.length || !x.r.length ? sScrivi(x.p, f, decimali) : '';
    for (const { k, r } of x.r) out += (k < 0 ? (f === TEX ? '-' : '−') : out ? '+' : '') + radScrivi(r, f);
    return out;
  }
  const eTex = (x, dec) => eScrivi(x, TEX, dec);
  const eTesto = (x, dec) => eScrivi(x, TESTO, dec);

  /** Vero se la forma esatta si legge a colpo d'occhio; altrimenti conviene il decimale. */
  function pulito(x, dec) {
    const t = prova(() => eTesto(x, dec));
    if (t === null || t.replace(/[()]/g, '').length > 13) return false;
    return (t.match(/\d+/g) || []).every(n => n.length <= 4) &&
      !(t.match(/√\d+/g) || []).some(n => n.length > 4);
  }

  /* ---------- lettura di ciò che si scrive ---------- */
  function qDec(t) {
    const [i, f = ''] = t.split(',');
    return q(BigInt((i || '0') + f), 10n ** BigInt(f.length));
  }
  class Sintassi extends Error {}
  /** Espressione con + − · / √ ( ) π. Ritorna {n, e, tex, pi}. */
  const CURSORE = '\\htmlClass{cursore-tex}{\\rule[-0.14em]{0.075em}{0.92em}}';
  function espressione(testo) {
    const t = testo.replace(/\s/g, '').replace(/\./g, ',').replace(/-/g, '−').replace(/[*×]/g, '·').replace(/:/g, '/');
    let i = 0, pi = 0;
    const cursore = () => (t[i] === '‸' ? (i++, CURSORE) : '');
    const errore = () => { throw new Sintassi(); };
    const op = (a, b, fn, fe) => ({ n: fn(a.n, b.n), e: a.e && b.e ? prova(() => fe(a.e, b.e)) : null });
    function somma() {
      let v;
      if (t[i] === '−') { i++; const w = prodotto(); v = { n: -w.n, e: w.e && eNeg(w.e), tex: '-' + w.tex }; }
      else v = prodotto();
      while (t[i] === '+' || t[i] === '−') {
        const c = t[i++], w = prodotto();
        v = { ...(c === '+' ? op(v, w, (a, b) => a + b, ePiu) : op(v, w, (a, b) => a - b, eMeno)), tex: v.tex + (c === '+' ? '+' : '-') + w.tex, somma: true };
      }
      return v;
    }
    function prodotto() {
      let v = fattore();
      for (;;) {
        if (t[i] === '‸') { v = { ...v, tex: v.tex + cursore(), nudo: null }; continue; }
        if (t[i] === '/') {
          i++;
          const w = fattore();
          v = { ...op(v, w, (a, b) => a / b, eDiv), tex: `\\frac{${v.nudo || v.tex}}{${w.nudo || w.tex}}` };
        } else if (t[i] === '·' || (i < t.length && /[\d√(π□]/.test(t[i]))) {
          const punto = t[i] === '·';
          if (punto) i++;
          const cifra = /\d/.test(t[i] || '');
          const w = fattore();
          v = { ...op(v, w, (a, b) => a * b, ePer), tex: v.tex + (punto || cifra ? '\\cdot ' : '') + w.tex };
        } else return v;
      }
    }
    function fattore() {
      const m = /^\d*,?\d*/.exec(t.slice(i))[0];
      if (/\d/.test(m)) {
        i += m.length;
        const x = qDec(m);
        return { n: qNum(x), e: eS(sQ(x)), tex: m.replace(',', '{,}') + cursore() };
      }
      // posto ancora vuoto, solo mentre si scrive
      if (t[i] === '□') { i++; return { n: 1, e: eI(1), tex: CURSORE + '\\square' }; }
      if (t[i] === 'π') { i++; pi++; return { n: 1, e: eI(1), tex: '\\pi' }; }
      if (t[i] === '√') {
        i++;
        const w = fattore();
        if (w.n < 0) errore();
        return { n: Math.sqrt(w.n), e: w.e && prova(() => eRad(eQuadrabile(w.e))), tex: `\\sqrt{${w.nudo || w.tex}}` };
      }
      if (t[i] === '(') {
        i++;
        const w = somma();
        // la parentesi ancora aperta in fondo si chiude da sola
        const chiusa = t[i] === ')';
        if (chiusa) i++; else if (i < t.length) errore();
        return { n: w.n, e: w.e, tex: `\\left(${w.tex}\\right${chiusa ? ')' : '.'}`, nudo: w.tex };
      }
      return errore();
    }
    const v = somma();
    if (i < t.length || !Number.isFinite(v.n)) errore();
    return { ...v, pi, decimale: t.includes(',') };
  }
  /** La formula com'è mentre la si scrive, col cursore e un riquadro dove manca qualcosa; null se non si lascia comporre. */
  function bozza(testo) {
    for (const coda of ['‸', '□']) {
      try { return espressione(testo + coda).tex; }
      catch (x) { if (!(x instanceof Sintassi || x instanceof Inesatto)) throw x; }
    }
    return null;
  }
  const eQuadrabile = x => (x.r.length ? no() : x.p);

  function leggiLato(testo) {
    if (!testo) return null;
    let v;
    try { v = espressione(testo); } catch (x) { if (x instanceof Sintassi || x instanceof Inesatto) return { rotto: true }; throw x; }
    if (v.pi) return { rotto: true };
    if (!(v.n > 0)) return { rotto: true, motivo: 'Un lato deve essere maggiore di zero.' };
    if (v.n > 1e9 || v.n < 1e-6) return { rotto: true, motivo: 'Lato fuori misura: usa valori fra 0,000001 e un miliardo.' };
    // con una radice di mezzo il dato si mostra semplificato: √27 diventa 3√3
    const corto = testo.includes('√') && v.e && prova(() => (eTesto(v.e, v.decimale).length <= 20 ? eTex(v.e, v.decimale) : null));
    return { n: v.n, e: v.e, scritto: v.tex, tex: corto || v.tex, decimale: v.decimale };
  }
  function leggiAngolo(testo) {
    if (!testo) return null;
    const t = testo.replace(/\s/g, '').replace(/\./g, ',').replace(/'/g, '′').replace(/"/g, '″');
    let g, tex;
    const m = /^(\d+(?:,\d+)?)°(?:(\d+(?:,\d+)?)′?)?$|^(\d+)°(\d+)′(\d+(?:,\d+)?)″?$/.exec(t);
    if (m) {
      const [gr, pr, se] = m[1] ? [m[1], m[2], null] : [m[3], m[4], m[5]];
      if ((pr && qNum(qDec(pr)) >= 60) || (se && qNum(qDec(se)) >= 60))
        return { rotto: true, motivo: 'Primi e secondi vanno da 0 a 59.' };
      g = qDec(gr);
      tex = virgola(gr.replace(',', '.')) + '^\\circ';
      if (pr) { g = qPiu(g, qDiv(qDec(pr), q(60))); tex += `\\,${pr.replace(',', '{,}')}'`; }
      if (se) { g = qPiu(g, qDiv(qDec(se), q(3600))); tex += `\\,${se.replace(',', '{,}')}''`; }
    } else {
      let v;
      try { v = espressione(t); } catch (x) { if (x instanceof Sintassi || x instanceof Inesatto) return { rotto: true }; throw x; }
      const r = v.e && !v.e.r.length ? sRaz(v.e.p) : null;
      if (v.pi > 1 || !r) return { rotto: true, motivo: v.pi ? undefined : 'Per un angolo servono gradi, oppure un multiplo di π.' };
      g = v.pi ? qPer(r, q(180)) : r;
      tex = v.pi ? v.tex : v.tex + '^\\circ';
    }
    const n = qNum(g);
    if (!(n > 0 && n < 180)) return { rotto: true, motivo: 'Un angolo interno sta fra 0° e 180°.' };
    return { n, q: g, tex, radianti: t.includes('π') };
  }

  /* ---------- risoluzione ---------- */
  const LATI = ['a', 'b', 'c'], ANG = ['alpha', 'beta', 'gamma'];
  const opp = { a: 'alpha', b: 'beta', c: 'gamma', alpha: 'a', beta: 'b', gamma: 'c' };
  const SIM = { a: 'a', b: 'b', c: 'c', alpha: '\\alpha', beta: '\\beta', gamma: '\\gamma' };
  const LETT = { a: 'a', b: 'b', c: 'c', alpha: 'α', beta: 'β', gamma: 'γ' };
  const rad = g => g * Math.PI / 180, gradi = r => r * 180 / Math.PI;
  const altri = x => LATI.filter(y => y !== x);

  const daCoseno = (x, y, z) => gradi(Math.acos(Math.max(-1, Math.min(1, (y * y + z * z - x * x) / (2 * y * z)))));
  const cosLati = (x, y, z) => eDiv(eS(sMeno(sPiu(eQuad(y), eQuad(z)), eQuad(x))), ePer(eI(2), ePer(y, z)));

  /** Tiene l'esatto solo se coincide col decimale. */
  const lato = (n, ex) => ({ n, e: ex && Math.abs(eNum(ex) - n) <= 1e-7 * Math.max(n, 1e-9) ? ex : null });

  /** Dai numeri e dagli esatti che ci sono, ricava gli angoli esatti che mancano. */
  function completa(t) {
    // lati uguali, angoli uguali
    for (const x of LATI) {
      const [y, z] = altri(x), X = opp[x], Y = opp[y], Z = opp[z];
      if (!(t[y].e && t[z].e && prova(() => eUg(t[y].e, t[z].e)))) continue;
      if (t[X].q && !t[Y].q) t[Y] = t[Z] = angolo(qPer(qPiu(q(180), qNeg(t[X].q)), q(1, 2)));
      else if (t[Y].q && !t[Z].q) t[Z] = angolo(t[Y].q);
      else if (t[Z].q && !t[Y].q) t[Y] = angolo(t[Z].q);
    }
    for (const x of ANG) if (!t[x].q) {
      const [y, z] = ANG.filter(k => k !== x);
      if (t[y].q && t[z].q) { t[x] = angolo(qPiu(q(180), qNeg(qPiu(t[y].q, t[z].q)))); }
    }
    for (const x of ANG) if (!t[x].q) {
      const c = candidato(t[x].n);
      if (!c) continue;
      const L = opp[x], [m, n] = altri(L);
      const perCoseno = t.a.e && t.b.e && t.c.e && prova(() => eUg(cosLati(t[L].e, t[m].e, t[n].e), cosE(c)));
      const perSeno = !perCoseno && ANG.some(k => k !== x && t[k].q && t[L].e && t[opp[k]].e &&
        prova(() => eUg(sinE(c), eDiv(ePer(t[L].e, sinE(t[k].q)), t[opp[k]].e))));
      if (perCoseno || perSeno) t[x] = angolo(c);
    }
    const noti = ANG.filter(k => t[k].q);
    if (noti.length === 2) {
      const x = ANG.find(k => !t[k].q);
      t[x] = angolo(qPiu(q(180), qNeg(qPiu(t[noti[0]].q, t[noti[1]].q))));
    }
    return t;
  }
  const angolo = g => ({ n: qNum(g), q: g });

  /**
   * dati: {a?, b?, c?, alpha?, beta?, gamma?} come usciti da leggiLato/leggiAngolo.
   * Ritorna {errore} | {parziale} | {caso, soluzioni:[…]}; ogni soluzione porta i suoi passi.
   */
  function risolvi(dati) {
    conVirgola = LATI.some(k => dati[k]?.decimale);
    const L = LATI.filter(k => dati[k]), A = ANG.filter(k => dati[k]);
    if (A.length === 2) {
      const tot = qPiu(dati[A[0]].q, dati[A[1]].q);
      if (qNum(tot) >= 180) return { errore: `${LETT[A[0]]} + ${LETT[A[1]]} fa ${gradiTesto(tot)}: la somma dei tre angoli è 180°, quindi due soli devono restare sotto.` };
      if (!L.length) {
        const x = ANG.find(k => !dati[k]);
        return { parziale: { [x]: angolo(qPiu(q(180), qNeg(tot))) } };
      }
    }
    if (L.length + A.length < 3) return { parziale: {} };
    if (L.length === 3) return treLati(dati);
    if (L.length === 1) return dueAngoli(dati, L[0], A);
    const x = opp[A[0]];
    return dati[x] ? angoloOpposto(dati, x, L.find(k => k !== x)) : angoloCompreso(dati, x);
  }

  function treLati(d) {
    for (const x of LATI) {
      const [y, z] = altri(x), som = d[y].n + d[z].n;
      if (d[x].n >= som * (1 - 1e-12)) {
        const v = d[y].e && d[z].e ? prova(() => ePiu(d[y].e, d[z].e)) : null;
        const ug = Math.abs(d[x].n - som) <= 1e-12 * som;
        return { errore: ug ? `${x} è uguale a ${y} + ${z}: il triangolo si schiaccia in un segmento.` : `${x} è troppo lungo: ${y} + ${z} fa ${valTesto(som, v)}, e ogni lato deve essere minore della somma degli altri due.` };
      }
    }
    const t = {};
    for (const x of LATI) t[x] = { n: d[x].n, e: d[x].e };
    for (const x of LATI) { const [y, z] = altri(x); t[opp[x]] = { n: daCoseno(d[x].n, d[y].n, d[z].n) }; }
    completa(t);
    t.passi = [passoCoseno(t, 'a'), passoCoseno(t, 'b'), passoSomma(t, 'gamma')];
    return { caso: 'Tre lati', soluzioni: [t] };
  }

  function angoloCompreso(d, x) {
    const [y, z] = altri(x), X = opp[x], g = d[X];
    const retto = g.n === 90;
    // (y−z)² + 4yz·sin²(X/2): non perde cifre quando l'angolo è piccolo
    const n = Math.sqrt((d[y].n - d[z].n) ** 2 + 4 * d[y].n * d[z].n * Math.sin(rad(g.n) / 2) ** 2);
    const ex = d[y].e && d[z].e && prova(() => {
      const m = ePer(ePer(eI(2), ePer(d[y].e, d[z].e)), cosE(g.q));
      if (m.r.length) no();
      return eRad(sMeno(sPiu(eQuad(d[y].e), eQuad(d[z].e)), m.p));
    });
    const t = { [y]: { n: d[y].n, e: d[y].e }, [z]: { n: d[z].n, e: d[z].e }, [x]: lato(n, ex), [X]: angolo(g.q) };
    for (const k of [y, z]) { const [m, w] = altri(k); t[opp[k]] = { n: daCoseno(t[k].n, t[m].n, t[w].n) }; }
    completa(t);
    const V = k => tx(t[k]);
    const quad = t[x].e && prova(() => eQuad(t[x].e));
    const primo = retto
      ? { t: 'Teorema di Pitagora', m: [`${x}=\\sqrt{${y}^2+${z}^2}=\\sqrt{${pot(V(y))}+${pot(V(z))}}`, `${x}${ug(t[x])}`] }
      : { t: 'Teorema del coseno', m: [`${x}^2=${y}^2+${z}^2-2${y}${z}\\cos ${SIM[X]}`, `${x}^2=${pot(V(y))}+${pot(V(z))}-2\\cdot ${par(V(y))}\\cdot ${par(V(z))}\\cdot ${cosTex(t[X], true)}${quad && pulito(eS(quad)) ? '=' + eTex(eS(quad)) : ''}`, `${x}${ug(t[x])}`] };
    t.passi = [primo, passoCoseno(t, y), passoSomma(t, opp[z])];
    return { caso: 'Due lati e l’angolo compreso', soluzioni: [t] };
  }

  function dueAngoli(d, x, A) {
    const manca = ANG.find(k => !d[k]);
    const t = {};
    for (const k of A) t[k] = angolo(d[k].q);
    t[manca] = angolo(qPiu(q(180), qNeg(qPiu(d[A[0]].q, d[A[1]].q))));
    t[x] = { n: d[x].n, e: d[x].e };
    const X = opp[x];
    for (const y of altri(x)) {
      const Y = opp[y];
      const n = d[x].n * Math.sin(rad(t[Y].n)) / Math.sin(rad(t[X].n));
      t[y] = lato(n, d[x].e && prova(() => eDiv(ePer(d[x].e, sinE(t[Y].q)), sinE(t[X].q))));
    }
    t.passi = [passoSomma(t, manca), ...altri(x).map(y => passoSeni(t, x, y))];
    return { caso: 'Un lato e due angoli', soluzioni: [t] };
  }

  /** x opposto all'angolo noto X, y l'altro lato noto, z da trovare: può avere due soluzioni. */
  function angoloOpposto(d, x, y) {
    const X = opp[x], Y = opp[y], z = LATI.find(k => k !== x && k !== y), Z = opp[z];
    const g = d[X], a = d[x].n, b = d[y].n, sen = Math.sin(rad(g.n)), cos = g.n === 90 ? 0 : Math.cos(rad(g.n));
    const h = b * sen;
    const altezzaE = d[y].e && prova(() => ePer(d[y].e, sinE(g.q)));
    const discE = altezzaE && d[x].e && prova(() => sMeno(eQuad(d[x].e), eQuad(altezzaE)));
    let disc = discE ? sNum(discE) : (a - h) * (a + h);
    if (Math.abs(disc) <= 1e-12 * a * a) disc = 0;
    if (g.n >= 90 && a <= b * (1 + 1e-12))
      return { errore: `${LETT[X]} è ${g.n === 90 ? 'retto' : 'ottuso'}, quindi ${x} deve essere il lato più lungo: qui invece non supera ${y}.` };
    if (disc < 0)
      return { errore: `${x} è troppo corto per chiudere il triangolo: con questi ${y} e ${LETT[X]} deve valere almeno ${valTesto(h, altezzaE)}.` };
    const proj = b * cos, r = Math.sqrt(disc);
    const projE = d[y].e && prova(() => ePer(d[y].e, cosE(g.q)));
    const radE = discE && prova(() => eRad(disc === 0 ? S0 : discE));
    const segni = disc === 0 ? [1] : [1, -1].filter(k => proj + k * r > 1e-10 * b);
    const soluzioni = segni.map(k => {
      const c = proj + k * r;
      const t = {
        [x]: { n: a, e: d[x].e }, [y]: { n: b, e: d[y].e }, [X]: angolo(g.q),
        [z]: lato(c, projE && radE && prova(() => (k > 0 ? ePiu : eMeno)(projE, radE)))
      };
      // l'angolo Y è acuto o ottuso a seconda del segno: lo dice il coseno, non l'arcoseno
      t[Y] = { n: disc === 0 ? 90 : gradi(Math.atan2(h, k * r)) };
      t[Z] = { n: 180 - g.n - t[Y].n };
      return completa(t);
    });
    soluzioni.forEach((t, i) => {
      const V = k => tx(t[k]);
      const sen2 = d[x].e && altezzaE && prova(() => eDiv(altezzaE, d[x].e));
      const due = soluzioni.length === 2;
      const acuto = due ? soluzioni[0][Y] : t[Y];
      const nota = [`\\sin ${SIM[Y]}=\\frac{${y}\\,\\sin ${SIM[X]}}{${x}}=${su(`${par(V(y))}\\cdot ${sinTex(t[X], true)}`, V(x))}${sen2 && pulito(sen2) ? '=' + eTex(sen2) : '\\approx ' + dec(h / a, 4)}`];
      if (due) nota.push(`${SIM[Y]}_1${ug(acuto)}\\qquad ${SIM[Y]}_2=180^\\circ-${SIM[Y]}_1${ug(soluzioni[1][Y])}`);
      else nota.push(`${SIM[Y]}${ug(t[Y])}`);
      t.passi = [
        { t: 'Teorema dei seni', m: nota, n: due ? `Vanno bene entrambi: ${LETT[Y]} acuto e ${LETT[Y]} ottuso. Qui sotto il triangolo ${i + 1}.` : null },
        passoSomma(t, Z), passoSeni(t, x, z)
      ];
    });
    return { caso: 'Due lati e un angolo non compreso', soluzioni };
  }

  /* ---------- passaggi ---------- */
  function dec(n, c) {
    c = c ?? (n >= 1 || n === 0 ? 2 : Math.min(8, 2 - Math.floor(Math.log10(Math.abs(n)))));
    return n.toFixed(c).replace('.', '{,}');
  }
  let conVirgola = false;   // dati scritti con la virgola: 7,35 resta 7,35 e non 147/20
  const bello = v => v.e && pulito(v.e, conVirgola);
  const tx = v => (v.q || (!('e' in v)) ? gradiTex(v) : bello(v) ? eTex(v.e, conVirgola) : dec(v.n));
  const esatto = v => (v.q ? finito(v.q) !== null : bello(v));
  const ug = v => (esatto(v) ? '=' : '\\approx ') + tx(v);
  const par = t => (/[+-]/.test(t.replace(/\{[^{}]*\}/g, '')) ? `\\left(${t}\\right)` : t);
  const pot = t => (/^[\d{},]+$/.test(t) ? t : `\\left(${t}\\right)`) + '^2';
  function gradiTex(v) {
    const f = v.q && finito(v.q);
    return (f && f.length <= 7 ? virgola(f) : dec(v.n, 2)) + '^\\circ';
  }
  const gradiTesto = g => { const f = finito(g); return (f || qNum(g).toFixed(2)).replace('.', ',') + '°'; };
  const valTesto = (n, ex) => (ex && pulito(ex) ? eTesto(ex) : dec(n).replace('{,}', ','));
  function funTex(nome, f, v, valore) {
    const x = valore && v.q && prova(() => f(v.q));
    if (!x || !pulito(x)) return `\\${nome} ${gradiTex(v)}`;
    const t = eTex(x);
    return eNum(x) < 0 ? `\\left(${t}\\right)` : par(t);
  }
  const cosTex = (v, valore) => funTex('cos', cosE, v, valore);
  const sinTex = (v, valore) => funTex('sin', sinE, v, valore);

  function passoSomma(t, X) {
    const [Y, Z] = ANG.filter(k => k !== X);
    return { t: 'Somma degli angoli', m: [`${SIM[X]}=180^\\circ-${gradiTex(t[Y])}-${gradiTex(t[Z])}${ug(t[X])}`] };
  }
  function passoCoseno(t, x) {
    const [y, z] = altri(x), X = SIM[opp[x]], V = k => tx(t[k]);
    const cE = t[x].e && t[y].e && t[z].e && prova(() => cosLati(t[x].e, t[y].e, t[z].e));
    const cN = (t[y].n ** 2 + t[z].n ** 2 - t[x].n ** 2) / (2 * t[y].n * t[z].n);
    return {
      t: 'Teorema del coseno', m: [
        `\\cos ${X}=\\frac{${y}^2+${z}^2-${x}^2}{2${y}${z}}=\\frac{${pot(V(y))}+${pot(V(z))}-${pot(V(x))}}{2\\cdot ${par(V(y))}\\cdot ${par(V(z))}}`,
        `\\cos ${X}${cE && pulito(cE) ? '=' + eTex(cE) : '\\approx ' + (Math.abs(cN) < 5e-5 ? '0' : dec(cN, 4))}\\;\\Rightarrow\\;${X}${ug(t[opp[x]])}`]
    };
  }
  const su = (a, b) => (b === '1' ? a : `\\frac{${a}}{${b}}`);
  function passoSeni(t, x, y) {
    const X = opp[x], Y = opp[y];
    return {
      t: 'Teorema dei seni', m: [
        `\\frac{${y}}{\\sin ${SIM[Y]}}=\\frac{${x}}{\\sin ${SIM[X]}}\\;\\Rightarrow\\;${y}=\\frac{${x}\\,\\sin ${SIM[Y]}}{\\sin ${SIM[X]}}`,
        `${y}=${su(`${par(tx(t[x]))}\\cdot ${sinTex(t[Y], true)}`, sinTex(t[X], true))}${ug(t[y])}`]
    };
  }

  /* ---------- misure ---------- */
  function misure(t) {
    const { a, b, c } = t, E = f => (a.e && b.e && c.e ? prova(f) : null);
    const P = a.n + b.n + c.n;
    const S = 0.5 * b.n * c.n * Math.sin(rad(t.alpha.n));
    let areaE = E(() => {
      const [A, B, C] = [a, b, c].map(x => eQuad(x.e));
      const due = sPer(sI(2), sPiu(sPiu(sPer(A, B), sPer(B, C)), sPer(C, A)));
      const q4 = sPiu(sPiu(sPer(A, A), sPer(B, B)), sPer(C, C));
      return ePer(eRad(sMeno(due, q4)), eI(1, 4));
    });
    // se un lato è una somma con radicale doppio Erone non basta: ½·y·z·sin X
    for (const x of LATI) if (!areaE) {
      const [y, z] = altri(x), g = t[opp[x]].q;
      if (g && t[y].e && t[z].e) areaE = prova(() => ePer(eI(1, 2), ePer(ePer(t[y].e, t[z].e), sinE(g))));
    }
    const area = lato(S, areaE);
    const per = lato(P, E(() => ePiu(ePiu(a.e, b.e), c.e)));
    const m = { area, perimetro: per };
    m.R = lato(a.n * b.n * c.n / (4 * S), area.e && E(() => eDiv(ePer(ePer(a.e, b.e), c.e), ePer(eI(4), area.e))));
    for (const x of LATI) if (!m.R.e && t[x].e && t[opp[x]].q)
      m.R = lato(m.R.n, prova(() => eDiv(t[x].e, ePer(eI(2), sinE(t[opp[x]].q)))));
    m.r = lato(2 * S / P, area.e && per.e && prova(() => eDiv(ePer(eI(2), area.e), per.e)));
    for (const x of LATI) {
      const [y, z] = altri(x), X = t[opp[x]];
      m['h' + x] = lato(2 * S / t[x].n, area.e && t[x].e && prova(() => eDiv(ePer(eI(2), area.e), t[x].e)));
      m['m' + x] = lato(0.5 * Math.sqrt(Math.max(0, 2 * t[y].n ** 2 + 2 * t[z].n ** 2 - t[x].n ** 2)),
        E(() => ePer(eI(1, 2), eRad(sMeno(sPer(sI(2), sPiu(eQuad(t[y].e), eQuad(t[z].e))), eQuad(t[x].e))))));
      m['b' + x] = lato(2 * t[y].n * t[z].n * Math.cos(rad(X.n) / 2) / (t[y].n + t[z].n), t[y].e && t[z].e && prova(() => {
        const c2 = X.q ? cosE(X.q) : cosLati(t[x].e || no(), t[y].e, t[z].e);
        if (c2.r.length) no();
        const mezzo = eRad(sPer(sPiu(S1, c2.p), sI(1, 2)));
        return eDiv(ePer(ePer(eI(2), ePer(t[y].e, t[z].e)), mezzo), ePiu(t[y].e, t[z].e));
      }));
    }
    return m;
  }

  function tipo(t) {
    const vic = (x, y) => Math.abs(x - y) < 1e-9 * Math.max(x, y);
    const n = [vic(t.a.n, t.b.n), vic(t.b.n, t.c.n), vic(t.a.n, t.c.n)].filter(Boolean).length;
    if (n === 3) return 'Equilatero';
    const max = Math.max(t.alpha.n, t.beta.n, t.gamma.n);
    const ang = Math.abs(max - 90) < 1e-7 ? 'rettangolo' : max > 90 ? 'ottusangolo' : 'acutangolo';
    return (n ? 'Isoscele ' : 'Scaleno ') + ang;
  }

  radice.Trigon = {
    leggiLato, leggiAngolo, bozza, risolvi, misure, tipo, eTex, eTesto, eNum, pulito, finito, qNum, q, dec, prova,
    LATI, ANG, opp, SIM, LETT, _: { sRad, s, sNum, eRad, eS, cosE, sinE, sInv, sPer, sUg, S1 }
  };
})(typeof window !== 'undefined' ? window : globalThis);
