# Trigon

Risolve un triangolo da tre dati e scrive i risultati come sul libro: 5√3, non 8,66.

**[Apri Trigon](https://fithzhood.github.io/trigon/trigon.html)**

- Valori esatti: radicali, frazioni e radicali doppi (√(41−20√3)), con il decimale accanto. L'interruttore √ / 0,0 li scambia.
- Si scrivono anche radicali (`5√3/2`), angoli in gradi, primi e secondi (`37°15′20″`) o in radianti (`π/4`).
- Tutti i casi, compreso quello con due soluzioni.
- Passaggi: teorema del coseno, dei seni, di Pitagora, con i numeri sostituiti.
- Area, perimetro, raggi, altezze, mediane e bisettrici; toccandole compaiono nella figura.

HTML, CSS e JavaScript senza compilazione; funziona senza rete. Le formule sono scritte con [KaTeX](https://katex.org) (licenza MIT), incluso in `lib/`.

`trigon-esatto.js` fa i conti (frazioni BigInt e somme di radicali), `trigon.js` l'interfaccia. Le prove: `node prove/motore.js`.
