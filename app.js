// Prova del trainer: schermata iniziale, scheda dell'esercizio, allenamento guidato, riepilogo.
import { creaFigura, nuovoSvg } from './figura.js';
import * as V from './voce.js';
import { FRASI } from './frasi.js';

// Valori della prova: cambiali qui.
const PROGRAMMA = {
  serie: 2,
  ripetizioni: 8,
  conto: 3, // secondi di conto alla rovescia dopo «Inizia la serie»
  codaSerie: 1, // secondi in cui l'ultima ripetizione resta sul numero
  recupero: 20, // secondi di recupero consigliato: poi aspetta te
  ricerca: 60, // solo per la stima della durata: tempo per trovare e regolare l'attrezzo
};

// tempo.a = prima fase (da d=0 a d=1), tempo.pa = pausa a fine prima fase, tempo.b = ritorno,
// tempo.pb = pausa a fine ritorno. spinta = la fase di sforzo.
// Ritmo «Impara» per principianti (vedi ricerche/tempi-di-esecuzione.md): 6 secondi a ripetizione.
const ESERCIZI = [
  {
    id: 'squat', nome: 'Squat a corpo libero', attrezzo: 'Corpo libero', zona: 'gambe e glutei',
    tempo: { a: 3, pa: 1, b: 2, pb: 0 }, fasi: ['Scendi piano', 'Sali'], spinta: 'b', miniatura: 1,
    ritmo: 'Scendi in 3 secondi, fermati 1 in basso, risali in 2.',
    muscoli: ['Quadricipiti', 'Glutei'],
    indicazioni: ['Fianchi indietro, come per sederti', 'Ginocchia in linea con le punte', 'Petto in fuori, schiena dritta'],
    preparazione: ['Ti basta uno spazio libero di due passi.', 'Piedi larghi come le spalle, punte appena in fuori.'],
  },
  {
    id: 'panca', nome: 'Panca con manubri', attrezzo: 'Panca e manubri', zona: 'petto e braccia',
    tempo: { a: 3, pa: 1, b: 2, pb: 0 }, fasi: ['Scendi piano', 'Spingi'], spinta: 'b', miniatura: 0.12,
    ritmo: 'Scendi in 3 secondi, fermati 1 vicino al petto, spingi in 2.',
    muscoli: ['Pettorali', 'Tricipiti', 'Deltoidi anteriori'],
    indicazioni: ['Piedi a terra, schiena appoggiata', 'Gomiti a 45 gradi dal busto', 'Scendi piano fino al petto'],
    preparazione: ['Trova una panca piana e due manubri leggeri.', 'Siediti con i manubri sulle cosce, poi sdraiati.', 'Piedi ben appoggiati a terra.'],
  },
  {
    id: 'lat', nome: 'Lat machine', attrezzo: 'Macchina', zona: 'schiena e braccia',
    tempo: { a: 2, pa: 1, b: 3, pb: 0 }, fasi: ['Tira', 'Risali piano'], spinta: 'a', miniatura: 0.92,
    ritmo: 'Tira in 2 secondi, fermati 1 al petto, risali in 3.',
    muscoli: ['Dorsali', 'Bicipiti'],
    indicazioni: ['Petto in fuori, spalle basse', 'Tira la sbarra al petto alto', 'Risali piano, senza dondolare'],
    preparazione: ['Trova la lat machine.', 'Regola il fermo sulle cosce.', 'Scegli un peso leggero.'],
  },
];

const NUMERI = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove', 'venti', 'ventuno', 'ventidue', 'ventitré', 'ventiquattro', 'venticinque', 'ventisei', 'ventisette', 'ventotto', 'ventinove', 'trenta'];
const numero = (n) => NUMERI[n] || String(n);
const META_SERIE = ['meta_a', 'meta_b'];
const RECUPERO_FRASI = ['rec_a', 'rec_b', 'rec_c'];
const scegli = (a, i) => a[i % a.length];

const $ = (id) => document.getElementById(id);
const riduci = matchMedia('(prefers-reduced-motion: reduce)');

function h(tag, attrs = {}, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, String(v));
  }
  for (const f of figli.flat()) if (f != null && f !== false) e.append(f); // le stringhe diventano nodi di testo
  return e;
}
function testo(el, t) { const s = String(t); if (el.textContent !== s) el.textContent = s; }
function svuota(el) { while (el.firstChild) el.firstChild.remove(); }

const ease = (s) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, s)));
const ciclo = (es) => es.tempo.a + (es.tempo.pa || 0) + es.tempo.b + (es.tempo.pb || 0);

// Posizione nel movimento al tempo t (secondi dall'inizio della ripetizione).
function posaAlTempo(es, t) {
  const c = ciclo(es);
  const x = ((t % c) + c) % c;
  const { a, b } = es.tempo;
  const pa = es.tempo.pa || 0;
  if (x < a) { const s = x / a; return { d: ease(s), fase: 0, s }; }
  if (x < a + pa) return { d: 1, fase: 0, s: 1, ferma: true };
  if (x < a + pa + b) { const s = (x - a - pa) / b; return { d: 1 - ease(s), fase: 1, s }; }
  return { d: 0, fase: 1, s: 1, ferma: true };
}
function sforzo(es, p) {
  const spinta = es.spinta === 'a' ? 0 : 1;
  if (riduci.matches) return 0.9;
  return p.fase === spinta ? 0.62 + 0.38 * Math.sin(Math.PI * p.s) : 0.62;
}

// ---------- Un solo ciclo di animazione per tutta la pagina ----------
const animatori = new Set();
let raf = 0;
let ultimo = 0;
function giro(ora) {
  const dt = ultimo ? Math.min(0.25, (ora - ultimo) / 1000) : 0;
  ultimo = ora;
  for (const a of [...animatori]) a(dt, ora);
  if (animatori.size) raf = requestAnimationFrame(giro);
  else { raf = 0; ultimo = 0; }
}
function anima(f) { animatori.add(f); if (!raf) { ultimo = 0; raf = requestAnimationFrame(giro); } }
function ferma(f) { animatori.delete(f); }

// ---------- Schermate ----------
function mostra(nome) {
  for (const s of document.querySelectorAll('[data-schermata]')) {
    if (s.tagName === 'BODY') continue;
    s.hidden = s.dataset.schermata !== nome;
  }
  document.body.dataset.schermata = nome;
  if (nome === 'home' || nome === 'dettaglio') impostaFase('');
  if (nome !== 'allenamento') document.body.classList.remove('in-pausa');
  window.scrollTo(0, 0);
}

const COLORE_FASE = { '': '#E8ECEE', prepara: '#F3BF1F', conto: '#F3BF1F', serie: '#E8ECEE', recupero: '#2251B8', fine: '#17794A' };
function impostaFase(f) {
  document.body.dataset.fase = f;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', COLORE_FASE[f] || COLORE_FASE['']);
}

// ---------- Preferenze ----------
const pref = { voce: true, comandi: V.ascolto.disponibile };

function impostaPrefVoce(v) {
  pref.voce = v;
  V.impostaVoce(v);
  $('pref-voce').checked = v;
  $('btn-voce').setAttribute('aria-pressed', String(v));
}

// ---------- Schermata iniziale ----------
const miniature = [];

function durataTotale() {
  let s = 0;
  ESERCIZI.forEach((es, i) => {
    s += PROGRAMMA.ricerca + PROGRAMMA.serie * (PROGRAMMA.conto + PROGRAMMA.ripetizioni * ciclo(es) + PROGRAMMA.codaSerie);
    s += PROGRAMMA.recupero * (PROGRAMMA.serie - 1);
  });
  return s;
}

function costruisciHome() {
  const lista = $('lista-esercizi');
  ESERCIZI.forEach((es, i) => {
    const svg = nuovoSvg('figura-svg miniatura-svg');
    const fig = creaFigura(svg, es.id);
    fig.aggiorna(es.miniatura, 0.85);
    miniature.push({ fig, es, ritardo: 0.25 + i * 0.3 });
    const scheda = h('button', { class: 'scheda', type: 'button', onclick: () => apriDettaglio(i) },
      h('span', { class: 'scheda-num', 'aria-hidden': 'true' }, String(i + 1)),
      h('span', { class: 'scheda-palco' }, svg),
      h('span', { class: 'scheda-testo' },
        h('span', { class: 'scheda-nome' }, es.nome),
        h('span', { class: 'scheda-meta' }, `${PROGRAMMA.serie} serie da ${PROGRAMMA.ripetizioni}, ${es.zona}`)),
      h('span', { class: 'scheda-vai', 'aria-hidden': 'true' }, freccia()));
    lista.append(h('li', {}, scheda));
  });
  testo($('durata-stimata'), String(Math.max(1, Math.round(durataTotale() / 60))));
  testo($('home-programma'), `${numero(PROGRAMMA.serie).replace(/^./, (c) => c.toUpperCase())} serie da ${numero(PROGRAMMA.ripetizioni)} ripetizioni per esercizio.`);

  // Un solo momento di movimento all'apertura: ogni miniatura fa una ripetizione e si ferma.
  if (!riduci.matches) {
    let t = 0;
    const intro = (dt) => {
      t += dt;
      let finito = true;
      for (const m of miniature) {
        const s = (t - m.ritardo) / 2.2;
        if (s < 1) finito = false;
        if (s <= 0) continue;
        const altro = m.es.miniatura > 0.5 ? 0 : 1;
        const k = Math.sin(Math.PI * Math.min(1, s)) ** 2;
        m.fig.aggiorna(m.es.miniatura + (altro - m.es.miniatura) * k, 0.85);
      }
      if (finito) ferma(intro);
    };
    anima(intro);
  }
}

function freccia() {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M9 5l7 7-7 7');
  s.append(p);
  return s;
}

// ---------- Scheda dell'esercizio ----------
let dettaglio = null;

function apriDettaglio(i) {
  const es = ESERCIZI[i];
  testo($('det-nome'), es.nome);
  testo($('det-meta'), `${es.attrezzo}, ${es.zona}. ${PROGRAMMA.serie} serie da ${PROGRAMMA.ripetizioni}.`);
  testo($('det-ritmo'), es.ritmo);
  const mus = $('det-muscoli');
  svuota(mus);
  for (const m of es.muscoli) mus.append(h('li', {}, m));
  const ind = $('det-indicazioni');
  svuota(ind);
  for (const c of es.indicazioni) ind.append(h('li', {}, c));
  const fig = creaFigura($('det-svg'), es.id);
  dettaglio = { es, fig, t: 0, fase: -1, gira: !riduci.matches };
  if (!dettaglio.gira) fig.aggiorna(es.miniatura, 0.9);
  aggiornaPlay();
  mostra('dettaglio');
  anima(animaDettaglio);
  $('det-indietro').focus({ preventScroll: true });
}

function animaDettaglio(dt) {
  const D = dettaglio;
  if (!D || document.body.dataset.schermata !== 'dettaglio') { ferma(animaDettaglio); return; }
  if (!D.gira) { testo($('det-fase'), 'Posa chiave'); return; }
  D.t += dt;
  const p = posaAlTempo(D.es, D.t);
  D.fig.aggiorna(p.d, sforzo(D.es, p));
  testo($('det-fase'), p.ferma ? 'Fermo' : D.es.fasi[p.fase]);
}

function aggiornaPlay() {
  const b = $('det-play');
  testo(b, dettaglio && dettaglio.gira ? 'Ferma' : 'Mostra il movimento');
  b.setAttribute('aria-pressed', String(!!(dettaglio && dettaglio.gira)));
  if (dettaglio) dettaglio.fase = -1;
}

// ---------- Schermo acceso ----------
const schermo = { disponibile: 'wakeLock' in navigator, voluto: false, lock: null, esito: 'Non richiesto' };
async function schermoAcceso(on) {
  schermo.voluto = on;
  if (!schermo.disponibile) return;
  try {
    if (on && !schermo.lock) {
      schermo.lock = await navigator.wakeLock.request('screen');
      schermo.esito = 'Attivo';
      schermo.lock.addEventListener('release', () => { schermo.lock = null; schermo.esito = 'Rilasciato'; });
    } else if (!on && schermo.lock) {
      await schermo.lock.release();
      schermo.lock = null;
    }
  } catch (e) {
    schermo.esito = 'Rifiutato: ' + ((e && e.name) || e);
  }
}

// ---------- Allenamento guidato ----------
// Percorso: per ogni esercizio «prepara» (aspetta te) → per ogni serie «conto» → «serie» → «recupero»
// (tranne dopo l'ultima serie). Né la preparazione né il recupero partono da soli: li chiudi tu.
const A = {
  attivo: false, percorso: [], i: 0, t: 0, t0: 0, pausa: false,
  tempoAttivo: 0, ripetizioni: 0, serieFatte: 0, ripSerie: 0,
  figura: null, figuraId: '', termina: 0, cache: {},
};

function costruisciPercorso() {
  const s = [];
  ESERCIZI.forEach((es, i) => {
    s.push({ tipo: 'prepara', es: i });
    for (let k = 1; k <= PROGRAMMA.serie; k++) {
      s.push({ tipo: 'conto', es: i, serie: k, durata: PROGRAMMA.conto });
      s.push({ tipo: 'serie', es: i, serie: k, durata: PROGRAMMA.ripetizioni * ciclo(es), coda: PROGRAMMA.codaSerie });
      if (k < PROGRAMMA.serie) s.push({ tipo: 'recupero', es: i, serie: k, durata: PROGRAMMA.recupero });
    }
  });
  return s;
}

const seg = () => A.percorso[A.i];
const inAttesa = (s) => s.tipo === 'prepara' || s.tipo === 'recupero';

function inizia() {
  // Tutto quello che segue avviene dentro il tocco: su iPhone sblocca voce e microfono.
  V.sblocca();
  if (pref.comandi && V.ascolto.disponibile) V.avviaAscolto(comando);
  schermoAcceso(true);
  Object.assign(A, {
    attivo: true, percorso: costruisciPercorso(), i: 0, t: 0, t0: Date.now(), pausa: false,
    tempoAttivo: 0, ripetizioni: 0, serieFatte: 0, ripSerie: 0, figuraId: '', termina: 0, cache: {},
  });
  testo($('btn-termina'), 'Termina');
  document.body.classList.remove('in-pausa');
  mostra('allenamento');
  entra();
  anima(passo);
  aggiornaAscoltoUI();
}

function figuraPer(es, d = 0) {
  if (A.figuraId !== es.id) {
    A.figura = creaFigura($('all-svg'), es.id);
    A.figuraId = es.id;
  }
  A.figura.aggiorna(d, 0.75);
}

function annuncia(t) { testo($('annuncio'), t); }

function impostaRighe(righe) {
  const ul = $('all-righe');
  svuota(ul);
  for (const r of righe) ul.append(h('li', {}, r));
}

function entra() {
  const s = seg();
  A.t = 0;
  A.t0 = Date.now();
  A.cache = {};
  A.ripSerie = 0;
  const es = ESERCIZI[s.es];
  impostaFase(s.tipo);
  $('all-pannello').dataset.tipo = s.tipo;
  impostaRighe([]);
  testo($('all-esercizio'), es.nome);
  testo($('all-indicazione'), '');

  // Quali pulsanti servono in questa fase.
  const attesa = inAttesa(s);
  $('btn-inizia-serie').hidden = !attesa;
  $('btn-pausa').hidden = attesa;
  $('btn-salta').hidden = s.tipo === 'recupero';
  testo($('btn-salta'), s.tipo === 'prepara' ? 'Salta esercizio' : 'Salta la serie');

  if (s.tipo === 'prepara') {
    figuraPer(es, es.miniatura);
    testo($('all-serie'), `Esercizio ${s.es + 1} di ${ESERCIZI.length}`);
    testo($('all-numero'), '');
    testo($('all-fase'), 'Prepara l’attrezzo');
    testo($('all-conta'), '');
    testo($('all-indicazione'), 'Quando sei pronto, tocca «Inizia la serie» o di’ «pronto».');
    impostaRighe(es.preparazione);
    V.parla('prep_' + es.id);
    annuncia(`${es.nome}: prepara l'attrezzo.`);
  } else if (s.tipo === 'conto') {
    figuraPer(es, 0);
    testo($('all-serie'), `Serie ${s.serie} di ${PROGRAMMA.serie}`);
    testo($('all-indicazione'), es.indicazioni[0]);
    V.parla('n' + PROGRAMMA.conto);
    annuncia(`Serie ${s.serie} di ${PROGRAMMA.serie}: parto tra ${PROGRAMMA.conto} secondi.`);
  } else if (s.tipo === 'serie') {
    figuraPer(es, 0);
    testo($('all-serie'), `Serie ${s.serie} di ${PROGRAMMA.serie}`);
    testo($('all-indicazione'), es.indicazioni[0]);
    costruisciTacche();
    V.parla('via');
    annuncia(`Serie ${s.serie} di ${PROGRAMMA.serie}: via.`);
  } else if (s.tipo === 'recupero') {
    figuraPer(es, es.miniatura);
    testo($('all-serie'), `${es.nome}: serie ${s.serie} di ${PROGRAMMA.serie} fatta`);
    testo($('all-indicazione'), `Prossima: serie ${s.serie + 1} di ${PROGRAMMA.serie}. Ricordati:`);
    impostaRighe(es.indicazioni);
    V.parla(RECUPERO_FRASI[(A.serieFatte - 1 + RECUPERO_FRASI.length) % RECUPERO_FRASI.length]);
    annuncia(`Recupero consigliato: ${s.durata} secondi. Quando sei pronto, inizia la serie.`);
  }
  aggiornaPausaUI();
}

function costruisciTacche() {
  const c = $('all-tacche');
  svuota(c);
  for (let i = 0; i < PROGRAMMA.ripetizioni; i++) c.append(h('span', {}));
}

function passo(dt) {
  if (!A.attivo) { ferma(passo); return; }
  const s = seg();
  if (!A.pausa) {
    const prima = A.t;
    A.tempoAttivo += dt;
    if (s.tipo === 'recupero') A.t = (Date.now() - A.t0) / 1000; // a orologio: non si ferma a schermo spento
    else if (s.tipo !== 'prepara') A.t += dt;
    if (s.tipo !== 'prepara') eventi(s, prima, A.t);
    if (s.tipo === 'conto' && A.t >= s.durata) { avanza(); return; }
    if (s.tipo === 'serie' && A.t >= s.durata + s.coda) { avanza(); return; }
  }
  disegna(seg());
}

function eventi(s, prima, ora) {
  const passato = (x) => prima < x && ora >= x;
  const es = ESERCIZI[s.es];
  if (s.tipo === 'conto') {
    for (let n = PROGRAMMA.conto - 1; n >= 1; n--) if (passato(PROGRAMMA.conto - n)) V.parla('n' + n);
  } else if (s.tipo === 'serie') {
    const c = ciclo(es);
    const tot = PROGRAMMA.ripetizioni;
    for (let k = 1; k <= tot; k++) {
      if (passato(k * c)) {
        A.ripSerie = k;
        A.ripetizioni++;
        if (k === tot) A.serieFatte++;
        // Durante la serie la voce dice quasi solo il numero: il resto va nel recupero.
        if (k <= 20) V.parla('n' + k);
      }
      // Due frasi brevi per serie, nel respiro tra un numero e l'altro.
      if (k === Math.floor(tot / 2) && passato(k * c + 0.9)) V.parla(scegli(META_SERIE, A.serieFatte));
      if (k === tot - 1 && passato(k * c + 0.9)) V.parla('ancora');
    }
  } else if (s.tipo === 'recupero') {
    if (passato(s.durata)) {
      V.parla('rec_finito');
      annuncia('Recupero finito. Quando sei pronto, inizia la serie.');
    }
  }
}

function avanza() {
  A.i++;
  if (A.i >= A.percorso.length) { concludi(true); return; }
  entra();
}

const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

function disegna(s) {
  const es = ESERCIZI[s.es];
  const C = A.cache;
  if (s.tipo === 'prepara') {
    testo($('all-fase'), 'Prepara l’attrezzo');
  } else if (s.tipo === 'conto') {
    const resto = Math.max(0, s.durata - A.t);
    if (C.n !== Math.ceil(resto)) { C.n = Math.ceil(resto); testo($('all-numero'), C.n); testo($('all-conta'), C.n === 1 ? '1 secondo' : `${C.n} secondi`); }
    testo($('all-fase'), A.pausa ? 'In pausa' : 'Preparati');
    $('all-barra').style.transform = `scaleX(${(A.t / s.durata).toFixed(4)})`;
  } else if (s.tipo === 'serie') {
    const c = ciclo(es);
    const tt = Math.min(A.t, s.durata - 1e-4);
    const p = posaAlTempo(es, tt);
    A.figura.aggiorna(p.d, sforzo(es, p));
    const fatte = Math.min(PROGRAMMA.ripetizioni, Math.floor(A.t / c + 1e-6));
    if (C.n !== fatte) {
      C.n = fatte;
      testo($('all-numero'), fatte);
      testo($('all-conta'), `${fatte} di ${PROGRAMMA.ripetizioni}`);
      const t = $('all-tacche').children;
      for (let i = 0; i < t.length; i++) t[i].classList.toggle('fatta', i < fatte);
    }
    testo($('all-fase'), A.pausa ? 'In pausa' : A.t >= s.durata ? 'Serie finita' : p.ferma ? 'Fermo' : es.fasi[p.fase]);
    // La barra si riempie nella prima fase e si svuota nel ritorno: segue il movimento, a tempo.
    const v = A.t >= s.durata ? 0 : p.fase === 0 ? p.s : 1 - p.s;
    $('all-barra').style.transform = `scaleX(${v.toFixed(4)})`;
  } else if (s.tipo === 'recupero') {
    const resto = s.durata - A.t;
    if (resto > 0) {
      const n = Math.ceil(resto);
      if (C.n !== n) { C.n = n; testo($('all-numero'), n); testo($('all-conta'), n === 1 ? '1 secondo' : `${n} secondi`); }
      testo($('all-fase'), 'Recupero');
      $('all-barra').style.transform = `scaleX(${(resto / s.durata).toFixed(4)})`;
    } else {
      const sec = Math.floor(A.t);
      if (C.n !== 'x' + sec) { C.n = 'x' + sec; testo($('all-numero'), sec); testo($('all-conta'), `Recuperi da ${mmss(sec)}`); }
      testo($('all-fase'), 'Quando sei pronto');
      $('all-barra').style.transform = 'scaleX(0)';
    }
  }
}

function pausa(on, { muta = false } = {}) {
  if (!A.attivo || A.pausa === on) return;
  if (inAttesa(seg())) return; // niente timer da fermare
  A.pausa = on;
  aggiornaPausaUI();
  if (muta) return;
  V.parla(on ? 'pausa' : 'riprendi');
}

function aggiornaPausaUI() {
  document.body.classList.toggle('in-pausa', A.pausa);
  const b = $('btn-pausa');
  testo(b, A.pausa ? 'Riprendi' : 'Pausa');
  b.setAttribute('aria-pressed', String(A.pausa));
}

// «Inizia la serie»: da «prepara» o da «recupero» si passa al conto alla rovescia.
function iniziaSerie() {
  if (!A.attivo) return;
  const s = seg();
  if (!inAttesa(s)) return;
  avanza();
}

function vaiA(indice) {
  if (A.pausa) { A.pausa = false; aggiornaPausaUI(); }
  if (indice < 0 || indice >= A.percorso.length) { concludi(true); return; }
  A.i = indice;
  entra();
}

function salta() {
  if (!A.attivo) return;
  const s = seg();
  if (s.tipo === 'recupero') { iniziaSerie(); return; }
  const dopo = A.percorso.findIndex((x, j) => j > A.i && (s.tipo === 'prepara' ? x.tipo === 'prepara' : x.tipo === 'recupero' || x.tipo === 'prepara'));
  vaiA(dopo);
}

function comando(c) {
  if (!A.attivo) return;
  if (c === 'pausa') pausa(true);
  else if (c === 'riprendi') pausa(false);
  else if (c === 'via') { if (A.pausa) pausa(false); else iniziaSerie(); }
  else if (c === 'avanti') salta();
}

function concludi(completo) {
  if (!A.attivo) return;
  A.attivo = false;
  ferma(passo);
  V.fermaAscolto();
  schermoAcceso(false);
  document.body.classList.remove('in-pausa');
  impostaFase('fine');
  mostra('fine');
  const tot = PROGRAMMA.serie * PROGRAMMA.ripetizioni * ESERCIZI.length;
  const sec = Math.round(A.tempoAttivo);
  testo($('fine-tempo'), mmss(sec));
  testo($('fine-rip'), String(A.ripetizioni));
  testo($('fine-serie'), `${A.serieFatte} di ${PROGRAMMA.serie * ESERCIZI.length}`);
  const tutto = completo && A.ripetizioni >= tot;
  testo($('fine-titolo'), tutto ? 'Fatto.' : 'Per oggi basta.');
  testo($('fine-frase'), tutto
    ? 'Hai completato tutte le serie, con il ritmo giusto. La costanza conta più del carico: ci vediamo al prossimo allenamento.'
    : 'Anche un allenamento breve conta. La prossima volta proviamo ad arrivare in fondo, con calma.');
  V.parla(tutto ? 'fine_ok' : 'fine_parziale');
  $('fine-titolo').focus({ preventScroll: true });
}

function termina() {
  const b = $('btn-termina');
  if (A.termina && Date.now() - A.termina < 3500) { A.termina = 0; concludi(false); return; }
  A.termina = Date.now();
  testo(b, 'Tocca ancora');
  setTimeout(() => { if (A.termina && Date.now() - A.termina >= 3400) { A.termina = 0; testo(b, 'Termina'); } }, 3500);
}

// ---------- Stato dell'ascolto a schermo ----------
function aggiornaAscoltoUI() {
  const a = V.ascolto;
  const el = $('all-ascolto');
  const riga = $('riga-ascolto');
  let t, st;
  if (!a.disponibile) { t = 'Comandi vocali non disponibili qui: usa i pulsanti.'; st = 'spento'; }
  else if (!a.voluto) { t = 'Microfono spento'; st = 'spento'; }
  else if (a.bloccato) { t = `Microfono bloccato (${a.errore || 'errore'})`; st = 'errore'; }
  else if (a.attivo && V.voce.parlando) { t = 'Parlo io: ti ascolto dopo'; st = 'attesa'; }
  else if (a.attivo) { t = 'Ti ascolto'; st = 'ascolto'; }
  else if (a.serveTocco) { t = 'Microfono fermo'; st = 'errore'; }
  else { t = 'Riattivo il microfono…'; st = 'attesa'; }
  testo(el, t);
  riga.dataset.stato = st;
  const frase = a.parziale || a.ultimaFrase;
  $('all-capito-riga').hidden = !(a.voluto && frase);
  if (frase) testo($('all-capito'), frase);
  $('fascia-mic').hidden = !(A.attivo && a.disponibile && pref.comandi && a.voluto && a.serveTocco);
  const mic = $('btn-microfono');
  mic.setAttribute('aria-pressed', String(!!a.voluto));
  mic.disabled = !a.disponibile;
  if (document.body.dataset.schermata === 'home' && $('diagnostica').open) disegnaDiagnostica();
}

// ---------- Diagnostica ----------
function standalone() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function righeDiagnostica() {
  const sn = (b) => (b ? 'Sì' : 'No');
  const a = V.ascolto;
  const voci = V.voce.vociItaliane.map((v) => `${v.name} (${v.lang}${v.localService ? ', sul dispositivo' : ''})`);
  const stato = [a.voluto ? 'voluto' : 'non voluto', a.attivo ? 'attivo' : 'non attivo', a.bloccato ? 'bloccato' : '', a.serveTocco ? 'serve un tocco' : ''].filter(Boolean).join(', ');
  return [
    ['Sintesi vocale', sn(V.voce.sintesi)],
    ['Voci italiane trovate', voci.length ? `${voci.length}: ${voci.join('; ')}` : 'Nessuna (può comparire dopo il primo tocco su «Prova la voce»)'],
    ['Voce scelta', V.voce.scelta ? V.voce.scelta.name : 'Quella predefinita del sistema'],
    ['Clip registrate', V.clip.caricato ? `${V.clip.chiavi.size} su ${Object.keys(FRASI).length}` : 'Elenco in caricamento'],
    ['Ultima frase detta', V.voce.ultimaChiave ? `${V.voce.ultimaChiave} (${V.voce.ultimaVia === 'clip' ? 'clip registrata' : 'voce di sistema'})` : 'Nessuna'],
    ['Riconoscimento vocale', a.disponibile ? `Sì (${a.nome})` : 'No'],
    ['Stato del microfono', stato || 'Mai avviato'],
    ['Ultimo errore del microfono', a.errore || 'Nessuno'],
    ['Ultima frase capita', a.ultimaFrase || 'Nessuna'],
    ['Wake Lock (schermo acceso)', schermo.disponibile ? `Sì (${schermo.esito})` : 'No'],
    ['Contesto sicuro', sn(globalThis.isSecureContext)],
    ['Modalità installata', sn(standalone())],
    ['User agent', navigator.userAgent],
  ];
}

function disegnaDiagnostica() {
  const dl = $('diag-elenco');
  svuota(dl);
  for (const [k, v] of righeDiagnostica()) {
    const no = ['Sintesi vocale', 'Riconoscimento vocale', 'Voci italiane trovate'].includes(k) && (v === 'No' || v.startsWith('Nessuna'));
    dl.append(h('div', { class: 'diag-riga' + (no ? ' diag-no' : '') }, h('dt', {}, k), h('dd', {}, v)));
  }
  const a = V.ascolto;
  testo($('diag-ascolto-live'), a.voluto || a.parziale ? `Sento: ${a.parziale || '…'}` : a.ultimaFrase ? `Ultima frase capita: «${a.ultimaFrase}»` : '');
  const reg = $('diag-registro');
  svuota(reg);
  const righe = V.righeRegistro();
  if (!righe.length) reg.append(h('li', { class: 'diag-vuoto' }, 'Nessun evento ancora.'));
  for (const r of righe) reg.append(h('li', {}, r));
}

let provaAscoltoTimer = 0;
function provaAscolto() {
  if (!V.ascolto.disponibile) { disegnaDiagnostica(); return; }
  clearTimeout(provaAscoltoTimer);
  V.avviaAscolto(() => {});
  testo($('diag-prova-ascolto'), 'Parla ora…');
  provaAscoltoTimer = setTimeout(() => {
    V.fermaAscolto();
    testo($('diag-prova-ascolto'), 'Prova l\'ascolto');
    disegnaDiagnostica();
  }, 8000);
  disegnaDiagnostica();
}

function testoDiagnostica() {
  const righe = righeDiagnostica().map(([k, v]) => `${k}: ${v}`);
  righe.push('', 'Ultimi eventi del microfono (il più recente per primo):');
  const reg = V.righeRegistro();
  righe.push(...(reg.length ? reg : ['(nessuno)']));
  return righe.join('\n');
}

async function copiaDiagnostica() {
  const t = testoDiagnostica();
  const b = $('diag-copia');
  const area = $('diag-testo');
  let ok = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(t); ok = true; }
  } catch { ok = false; }
  if (ok) { area.hidden = true; testo(b, 'Copiato'); }
  else {
    // Ripiego: testo già selezionato, da copiare a mano (tieni premuto, «Copia»).
    area.hidden = false;
    area.value = t;
    area.focus();
    area.select();
    area.setSelectionRange(0, t.length);
    let fatto = false;
    try { fatto = document.execCommand('copy'); } catch { fatto = false; }
    testo(b, fatto ? 'Copiato' : 'Seleziona il testo e copialo');
  }
  setTimeout(() => testo(b, 'Copia diagnostica'), 3000);
}

function apriDiagnostica() {
  mostra('home');
  const d = $('diagnostica');
  d.open = true;
  V.ricaricaVoci();
  disegnaDiagnostica();
  d.scrollIntoView({ block: 'start' });
}

// ---------- Collegamenti ----------
function collega() {
  $('btn-inizia-home').addEventListener('click', inizia);
  $('btn-inizia-det').addEventListener('click', () => { ferma(animaDettaglio); inizia(); });
  $('det-indietro').addEventListener('click', () => { ferma(animaDettaglio); mostra('home'); });
  $('det-play').addEventListener('click', () => {
    if (!dettaglio) return;
    dettaglio.gira = !dettaglio.gira;
    aggiornaPlay();
    anima(animaDettaglio);
  });

  $('pref-voce').addEventListener('change', (e) => { impostaPrefVoce(e.target.checked); if (e.target.checked) { V.sblocca(); V.parla('voce_attiva'); } });
  const pc = $('pref-comandi');
  pc.checked = pref.comandi;
  pc.disabled = !V.ascolto.disponibile;
  if (!V.ascolto.disponibile) testo($('pref-comandi-nota'), 'Non disponibili in questo browser');
  pc.addEventListener('change', (e) => { pref.comandi = e.target.checked; });

  $('btn-voce').addEventListener('click', () => { V.sblocca(); impostaPrefVoce(!pref.voce); });
  $('btn-microfono').addEventListener('click', () => {
    if (V.ascolto.voluto) { V.fermaAscolto(); pref.comandi = false; }
    else { pref.comandi = true; V.avviaAscolto(comando); }
    $('pref-comandi').checked = pref.comandi;
    aggiornaAscoltoUI();
  });
  $('fascia-mic').addEventListener('click', () => { V.sblocca(); V.avviaAscolto(comando); aggiornaAscoltoUI(); });
  $('btn-pausa').addEventListener('click', () => pausa(!A.pausa));
  $('btn-salta').addEventListener('click', salta);
  $('btn-inizia-serie').addEventListener('click', () => {
    // Dentro il tocco: se il microfono si era spento, qui si può riaccendere.
    if (pref.comandi && V.ascolto.disponibile) V.avviaAscolto(comando);
    iniziaSerie();
  });
  $('btn-termina').addEventListener('click', termina);
  $('btn-torna').addEventListener('click', () => mostra('home'));
  $('btn-diag-fine').addEventListener('click', apriDiagnostica);

  $('diagnostica').addEventListener('toggle', () => { if ($('diagnostica').open) { V.ricaricaVoci(); disegnaDiagnostica(); } });
  $('diag-prova-voce').addEventListener('click', () => {
    V.sblocca();
    const prima = V.voce.attiva;
    V.impostaVoce(true);
    V.parla('prova');
    if (!prima) setTimeout(() => V.impostaVoce(pref.voce), 5000);
    setTimeout(disegnaDiagnostica, 400);
  });
  $('diag-prova-ascolto').addEventListener('click', provaAscolto);
  $('diag-copia').addEventListener('click', copiaDiagnostica);

  V.osserva(aggiornaAscoltoUI);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (schermo.voluto) schermoAcceso(true); }
    else if (A.attivo && !A.pausa && !inAttesa(seg())) pausa(true, { muta: true });
  });

  document.addEventListener('keydown', (e) => {
    if (!A.attivo || e.target.closest('input, textarea')) return;
    if (e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); pausa(!A.pausa); }
    else if (e.key === 'ArrowRight') salta();
  });
}

costruisciHome();
collega();
impostaPrefVoce(true);
aggiornaAscoltoUI();
mostra('home');
