# DESIGN.md — Trigon

## Soggetto e persone
Risolve un triangolo da tre dati. La usa chi fa o corregge esercizi di trigonometria: ha
il libro davanti, scrive tre numeri e vuole il risultato **come lo scrive il libro** (5√3, non 8,66).

## Regola dei valori
- Dalla radice si porta fuori sempre: chi scrive √27 legge subito = 3√3, e uscendo dalla casella resta 3√3;
- Se esiste una forma con radicali o frazioni che si legge a colpo d'occhio, è quella grande;
  il decimale sta accanto, piccolo. Se è un mostro, si mostra il decimale.
- «=» quando il decimale è esatto, «≈» quando è arrotondato. Mai un «=» bugiardo.
- L'interruttore √ / 0,0 scambia i due.

## Colori: tre coppie, dall'icona
Ogni lato ha il colore dell'angolo opposto, ovunque: figura, caselle, passaggi.
- Rosso `#C81E1E` — a, α
- Verde `#0A7F38` — b, β
- Blu `#1B57D6` — c, γ
- Carta `#EDF1F5` — fondo (il grigio dell'icona); Foglio `#FFFFFF` — i dati scritti dall'utente
- Inchiostro `#17202B` — testo e azione principale; Grafite `#566273` — testo secondario
Al buio gli stessi ruoli su ardesia `#151B23`. Si parte dal tema del telefono; il pulsante luna/sole lo scavalca.

## Tipografia
- Numeri e lettere dei simboli: Computer Modern (KaTeX), il carattere dei libri di matematica.
- Testo dell'interfaccia: il carattere del telefono.

## Dettaglio caratterizzante
La figura è viva: prende la forma vera mentre si scrive, e si tocca per scegliere un lato,
un angolo, un'altezza. Con due soluzioni l'altra resta tratteggiata dietro.

## Dato o ricavato
Casella bianca = scritto dall'utente. Senza fondo, col valore colorato = ricavato.
Al quarto dato il più vecchio lascia il posto, e l'app lo dice.

## Glossario
dato, lato, angolo, altezza, mediana, bisettrice, raggio circoscritto (R), raggio inscritto (r),
passaggi. «Soluzione» solo quando ce ne sono due.

## Tono
Errore: quale dato, perché, che valore servirebbe. Niente punti esclamativi, niente emoji.

## Stati
Vuoto: triangolo generico con le lettere e tastiera aperta su a. Incompleto: due angoli danno
già il terzo e la forma. Errore: figura sbiadita e motivo. Risolto: misure e passaggi.

## Default
Riapre l'ultimo triangolo. Funziona senza rete: nell'APK le pagine sono dentro.
