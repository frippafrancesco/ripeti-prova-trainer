// Prova del trainer: schermata iniziale, scheda dell'esercizio, allenamento guidato, riepilogo.
import { creaFigura, nuovoSvg } from './figura.js';
import * as V from './voce.js';

// Valori della prova: cambiali qui.
const PROGRAMMA = {
  serie: 2,
  ripetizioni: 8,
  preparazione: 5, // secondi prima della prima serie di ogni esercizio
  recupero: 20, // secondi tra una serie e l'altra
  recuperoExtra: 20, // secondi aggiunti con «sì» o con il pulsante
};

// tempo.a = prima fase (da d=0 a d=1), tempo.b = ritorno. spinta = la fase di sforzo.
const ESERCIZI = [
  {
    id: 'squat', nome: 'Squat a corpo libero', voce: 'squat a corpo libero', attrezzo: 'Corpo libero', zona: 'gambe e glutei',
    tempo: { a: 2, b: 1 }, fasi: ['Scendi', 'Sali'], spinta: 'b', miniatura: 1,
    ritmo: 'Scendi in 2 secondi, risali in 1.',
    muscoli: ['Quadricipiti', 'Glutei'],
    indicazioni: ['Fianchi indietro, come per sederti', 'Ginocchia in linea con le punte', 'Petto in fuori, schiena dritta'],
  },
  {
    id: 'panca', nome: 'Panca con manubri', voce: 'panca con manubri', attrezzo: 'Panca e manubri', zona: 'petto e braccia',
    tempo: { a: 2, b: 1 }, fasi: ['Scendi piano', 'Spingi'], spinta: 'b', miniatura: 0.12,
    ritmo: 'Scendi in 2 secondi, spingi in 1.',
    muscoli: ['Pettorali', 'Tricipiti', 'Deltoidi anteriori'],
    indicazioni: ['Piedi a terra, schiena appoggiata', 'Gomiti a 45 gradi dal busto', 'Scendi piano fino al petto'],
  },
  {
    id: 'lat', nome: 'Lat machine', voce: 'lat machine', attrezzo: 'Macchina', zona: 'schiena e braccia',
    tempo: { a: 1, b: 2 }, fasi: ['Tira', 'Risali piano'], spinta: 'a', miniatura: 0.92,
    ritmo: 'Tira in 1 secondo, risali in 2.',
    muscoli: ['Dorsali', 'Bicipiti'],
    indicazioni: ['Petto in fuori, spalle basse', 'Tira la sbarra al petto alto', 'Risali piano, senza dondolare'],
  },
];

const NUMERI = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici', 'tredici', 'quattordici', 'quindici', 'sedici', 'diciassette', 'diciotto', 'diciannove', 'venti', 'ventuno', 'ventidue', 'ventitré', 'ventiquattro', 'venticinque', 'ventisei', 'ventisette', 'ventotto', 'ventinove', 'trenta'];
const numero = (n) => NUMERI[n] || String(n);
const META_SERIE = ['Metà serie, vai così.', 'Sei a metà. Ottimo ritmo.', 'Bene, continua così.'];
const FINE_SERIE = ['Serie finita. Ottimo lavoro.', 'Fatto. Respira con calma.', 'Serie finita. Bel controllo.'];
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
const ciclo = (es) => es.tempo.a + es.tempo.b;

// Posizione nel movimento al tempo t (secondi dall'inizio della ripetizione).
function posaAlTempo(es, t) {
  const c = ciclo(es);
  const x = ((t % c) + c) % c;
  if (x < es.tempo.a) { const s = x / es.tempo.a; return { d: ease(s), fase: 0, s }; }
  const s = (x - es.tempo.a) / es.tempo.b;
  return { d: 1 - ease(s), fase: 1, s };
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
  window.scrollTo(0, 0);
}

const COLORE_FASE = { '': '#E8ECEE', prep: '#F3BF1F', serie: '#E8ECEE', recupero: '#2251B8', fine: '#17794A' };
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
    s += PROGRAMMA.preparazione + PROGRAMMA.serie * PROGRAMMA.ripetizioni * ciclo(es);
    s += PROGRAMMA.recupero * (PROGRAMMA.serie - 1 + (i < ESERCIZI.length - 1 ? 1 : 0));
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
  if (p.fase !== D.fase) { D.fase = p.fase; testo($('det-fase'), D.es.fasi[p.fase]); }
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
const A = {
  attivo: false, percorso: [], i: 0, t: 0, pausa: false,
  tempoAttivo: 0, ripetizioni: 0, serieFatte: 0, ripSerie: 0,
  figura: null, figuraId: '', domandaFatta: false, termina: 0, cache: {},
};

function costruisciPercorso() {
  const s = [];
  ESERCIZI.forEach((es, i) => {
    s.push({ tipo: 'prep', es: i, durata: PROGRAMMA.preparazione });
    for (let k = 1; k <= PROGRAMMA.serie; k++) {
      s.push({ tipo: 'serie', es: i, serie: k, durata: PROGRAMMA.ripetizioni * ciclo(es) });
      const ultima = i === ESERCIZI.length - 1 && k === PROGRAMMA.serie;
      if (!ultima) {
        const prossimo = k < PROGRAMMA.serie ? { es: i, serie: k + 1 } : { es: i + 1, serie: 1 };
        s.push({ tipo: 'recupero', es: i, serie: k, durata: PROGRAMMA.recupero, prossimo });
      }
    }
  });
  return s;
}

const seg = () => A.percorso[A.i];

function inizia() {
  // Tutto quello che segue avviene dentro il tocco: su iPhone sblocca voce e microfono.
  V.sblocca();
  if (pref.comandi && V.ascolto.disponibile) V.avviaAscolto(comando);
  schermoAcceso(true);
  Object.assign(A, {
    attivo: true, percorso: costruisciPercorso(), i: 0, t: 0, pausa: false,
    tempoAttivo: 0, ripetizioni: 0, serieFatte: 0, ripSerie: 0, figuraId: '', domandaFatta: false, termina: 0, cache: {},
  });
  document.body.classList.remove('in-pausa');
  mostra('allenamento');
  entra(true);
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

function entra(primo = false) {
  const s = seg();
  A.t = 0;
  A.cache = {};
  A.ripSerie = 0;
  const es = ESERCIZI[s.es];
  impostaFase(s.tipo);
  $('domanda').hidden = true;
  V.annullaDomanda();
  $('btn-piu').hidden = s.tipo !== 'recupero';
  testo($('btn-salta'), s.tipo === 'recupero' ? 'Salta' : s.tipo === 'prep' ? 'Parti subito' : 'Salta la serie');

  if (s.tipo === 'prep') {
    figuraPer(es, 0);
    testo($('all-esercizio'), es.nome);
    testo($('all-serie'), `Serie 1 di ${PROGRAMMA.serie}`);
    testo($('all-indicazione'), es.indicazioni[0]);
    V.parla(primo ? `Si comincia. ${es.voce}. In posizione.` : `${es.voce}. In posizione.`, { interrompi: !primo });
    annuncia(`${es.nome}: preparati.`);
  } else if (s.tipo === 'serie') {
    figuraPer(es, 0);
    testo($('all-esercizio'), es.nome);
    testo($('all-serie'), `Serie ${s.serie} di ${PROGRAMMA.serie}`);
    testo($('all-indicazione'), es.indicazioni[0]);
    costruisciTacche();
    V.parla('Via!', { interrompi: true });
    annuncia(`Serie ${s.serie} di ${PROGRAMMA.serie}: via.`);
  } else if (s.tipo === 'recupero') {
    const pr = ESERCIZI[s.prossimo.es];
    figuraPer(pr, pr.miniatura);
    testo($('all-esercizio'), 'Recupero');
    testo($('all-serie'), `${es.nome}: serie ${s.serie} di ${PROGRAMMA.serie} fatta`);
    testo($('all-indicazione'), `Prossimo: ${pr.nome}, serie ${s.prossimo.serie} di ${PROGRAMMA.serie}.`);
    const poi = s.prossimo.es !== s.es ? ` Poi: ${pr.voce}.` : '';
    if (!A.domandaFatta) {
      A.domandaFatta = true;
      V.parla(`Recupero, ${numero(s.durata)} secondi.${poi} Come va? Vuoi più recupero?`);
      $('domanda').hidden = false;
      V.chiedi(rispostaDomanda, 8000);
    } else {
      V.parla(`Recupero, ${numero(s.durata)} secondi.${poi}`);
    }
    annuncia(`Recupero di ${s.durata} secondi. Prossimo: ${pr.nome}.`);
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
    A.t += dt;
    A.tempoAttivo += dt;
    eventi(s, prima, A.t);
    if (A.t >= s.durata) { avanza(); return; }
  }
  disegna(seg());
}

function eventi(s, prima, ora) {
  const passato = (x) => prima < x && ora >= x;
  const es = ESERCIZI[s.es];
  if (s.tipo === 'prep') {
    for (const n of [3, 2, 1]) if (passato(s.durata - n)) V.parla(numero(n), { interrompi: true });
  } else if (s.tipo === 'serie') {
    const c = ciclo(es);
    for (let k = 1; k <= PROGRAMMA.ripetizioni; k++) {
      if (!passato(k * c)) continue;
      A.ripSerie = k;
      A.ripetizioni++;
      const tot = PROGRAMMA.ripetizioni;
      let frase = numero(k) + (k === tot ? '!' : '.');
      if (k === tot) frase += ' ' + scegli(FINE_SERIE, A.serieFatte);
      else if (k === tot - 1) frase += ' Ancora una.';
      else if (k === Math.floor(tot / 2)) frase += ' ' + scegli(META_SERIE, A.serieFatte);
      else if (k === 2 || k === 5) {
        const ind = es.indicazioni[(k === 2 ? 1 : 2) % es.indicazioni.length];
        frase += ' ' + ind + '.';
        testo($('all-indicazione'), ind);
      }
      V.parla(frase, { interrompi: true });
      if (k === tot) A.serieFatte++;
    }
  } else if (s.tipo === 'recupero') {
    const stessa = s.prossimo.es === s.es;
    if (s.durata >= 15 && passato(s.durata - 10)) V.parla('Dieci secondi.');
    if (stessa) for (const n of [3, 2, 1]) if (passato(s.durata - n)) V.parla(numero(n), { interrompi: true });
  }
}

function avanza() {
  A.i++;
  if (A.i >= A.percorso.length) { concludi(true); return; }
  entra();
}

function disegna(s) {
  const es = ESERCIZI[s.es];
  const C = A.cache;
  const resto = Math.max(0, s.durata - A.t);
  if (s.tipo === 'prep') {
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
    testo($('all-fase'), A.pausa ? 'In pausa' : es.fasi[p.fase]);
    // La barra si riempie nella prima fase e si svuota nel ritorno: segue il movimento, a tempo.
    const v = p.fase === 0 ? p.s : 1 - p.s;
    $('all-barra').style.transform = `scaleX(${v.toFixed(4)})`;
  } else if (s.tipo === 'recupero') {
    if (C.n !== Math.ceil(resto)) { C.n = Math.ceil(resto); testo($('all-numero'), C.n); testo($('all-conta'), C.n === 1 ? '1 secondo' : `${C.n} secondi`); }
    testo($('all-fase'), A.pausa ? 'In pausa' : 'Recupero');
    $('all-barra').style.transform = `scaleX(${(resto / s.durata).toFixed(4)})`;
  }
}

function pausa(on, { muta = false } = {}) {
  if (!A.attivo || A.pausa === on) return;
  A.pausa = on;
  aggiornaPausaUI();
  if (muta) return;
  if (on) V.parla('Pausa. Quando vuoi, di\' riprendi, oppure tocca il pulsante.', { interrompi: true });
  else V.parla('Si riparte.', { interrompi: true });
}

function aggiornaPausaUI() {
  document.body.classList.toggle('in-pausa', A.pausa);
  const b = $('btn-pausa');
  testo(b, A.pausa ? 'Riprendi' : 'Pausa');
  b.setAttribute('aria-pressed', String(A.pausa));
}

function salta() {
  if (!A.attivo) return;
  V.parla('Avanti.', { interrompi: true });
  if (A.pausa) { A.pausa = false; aggiornaPausaUI(); }
  avanza();
}

function aggiungiRecupero(daVoce) {
  const s = seg();
  if (!A.attivo || s.tipo !== 'recupero') return;
  s.durata += PROGRAMMA.recuperoExtra;
  A.cache = {};
  V.parla(daVoce ? `Va bene, ${numero(PROGRAMMA.recuperoExtra)} secondi in più.` : `${numero(PROGRAMMA.recuperoExtra)} secondi in più.`, { interrompi: true });
}

function rispostaDomanda(r) {
  $('domanda').hidden = true;
  if (!A.attivo) return;
  if (r === 'si') aggiungiRecupero(true);
  else if (r === 'no') V.parla('D\'accordo, si riparte tra poco.', { interrompi: true });
  if (r) mostraCapito(r === 'si' ? 'sì' : 'no');
}

function comando(c, frase) {
  if (!A.attivo) return;
  mostraCapito(frase);
  if (c === 'pausa') pausa(true);
  else if (c === 'riprendi') pausa(false);
  else if (c === 'avanti') salta();
}

function mostraCapito(frase) {
  const q = $('all-capito');
  testo(q, frase);
  q.hidden = false;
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
  testo($('fine-tempo'), `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
  testo($('fine-rip'), String(A.ripetizioni));
  testo($('fine-serie'), `${A.serieFatte} di ${PROGRAMMA.serie * ESERCIZI.length}`);
  const tutto = completo && A.ripetizioni >= tot;
  testo($('fine-titolo'), tutto ? 'Fatto.' : 'Per oggi basta.');
  testo($('fine-frase'), tutto
    ? 'Hai completato tutte le serie, con il ritmo giusto. La costanza conta più del carico: ci vediamo al prossimo allenamento.'
    : 'Anche un allenamento breve conta. La prossima volta proviamo ad arrivare in fondo, con calma.');
  V.parla(tutto
    ? `Allenamento finito! Hai fatto ${A.ripetizioni} ripetizioni. Ottimo lavoro, ci vediamo alla prossima.`
    : `Allenamento terminato. Hai fatto ${A.ripetizioni} ripetizioni. Va bene così.`, { interrompi: true });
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
  else if (a.bloccato) { t = `Microfono non consentito (${a.errore}). Tocca il microfono per riprovare.`; st = 'errore'; }
  else if (!a.voluto) { t = 'Comandi vocali spenti.'; st = 'spento'; }
  else if (V.voce.parlando) { t = 'Parlo io, poi ti ascolto.'; st = 'attesa'; }
  else if (a.attivo) { t = a.modo === 'domanda' ? 'Ti ascolto: rispondi sì o no.' : 'Ti ascolto…'; st = 'ascolto'; }
  else { t = 'Riattivo l\'ascolto…'; st = 'attesa'; }
  testo(el, t);
  riga.dataset.stato = st;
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
  const voci = V.voce.vociItaliane.map((v) => `${v.name} (${v.lang}${v.localService ? ', sul dispositivo' : ''})`);
  return [
    ['Sintesi vocale', sn(V.voce.disponibile)],
    ['Voci italiane trovate', voci.length ? `${voci.length}: ${voci.join('; ')}` : 'Nessuna (può comparire dopo il primo tocco su «Prova la voce»)'],
    ['Voce scelta', V.voce.scelta ? V.voce.scelta.name : 'Quella predefinita del sistema'],
    ['Riconoscimento vocale', V.ascolto.disponibile ? `Sì (${V.ascolto.nome})` : 'No'],
    ['Ultimo tentativo di ascolto', V.ascolto.ultimoEsito + (V.ascolto.errore ? ` [codice: ${V.ascolto.errore}]` : '')],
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
    const no = k !== 'Modalità installata' && (v === 'No' || v.startsWith('No ') || v.startsWith('Nessuna'));
    dl.append(h('div', { class: 'diag-riga' + (no ? ' diag-no' : '') }, h('dt', {}, k), h('dd', {}, v)));
  }
  const a = V.ascolto;
  testo($('diag-ascolto-live'), a.voluto || a.parziale ? `Sento: ${a.parziale || '…'}` : a.ultimaFrase ? `Ultima frase capita: «${a.ultimaFrase}»` : '');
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
  }, 6000);
  disegnaDiagnostica();
}

async function copiaDiagnostica() {
  const t = righeDiagnostica().map(([k, v]) => `${k}: ${v}`).join('\n');
  const b = $('diag-copia');
  try {
    await navigator.clipboard.writeText(t);
    testo(b, 'Copiato');
  } catch {
    testo(b, 'Copia non riuscita: fai uno screenshot');
  }
  setTimeout(() => testo(b, 'Copia il resoconto'), 2500);
}

// ---------- Collegamenti ----------
function collega() {
  testo($('btn-piu'), `+${PROGRAMMA.recuperoExtra} s`);
  testo($('btn-si'), `Sì, ancora ${PROGRAMMA.recuperoExtra} s`);
  $('btn-inizia-home').addEventListener('click', inizia);
  $('btn-inizia-det').addEventListener('click', () => { ferma(animaDettaglio); inizia(); });
  $('det-indietro').addEventListener('click', () => { ferma(animaDettaglio); mostra('home'); });
  $('det-play').addEventListener('click', () => {
    if (!dettaglio) return;
    dettaglio.gira = !dettaglio.gira;
    aggiornaPlay();
    anima(animaDettaglio);
  });

  $('pref-voce').addEventListener('change', (e) => { impostaPrefVoce(e.target.checked); if (e.target.checked) { V.sblocca(); V.parla('Voce attiva.'); } });
  const pc = $('pref-comandi');
  pc.checked = pref.comandi;
  pc.disabled = !V.ascolto.disponibile;
  if (!V.ascolto.disponibile) testo($('pref-comandi-nota'), 'Non disponibili in questo browser');
  pc.addEventListener('change', (e) => { pref.comandi = e.target.checked; });

  $('btn-voce').addEventListener('click', () => impostaPrefVoce(!pref.voce));
  $('btn-microfono').addEventListener('click', () => {
    if (V.ascolto.voluto) { V.fermaAscolto(); pref.comandi = false; }
    else { pref.comandi = true; V.avviaAscolto(comando); }
    $('pref-comandi').checked = pref.comandi;
    aggiornaAscoltoUI();
  });
  $('btn-pausa').addEventListener('click', () => pausa(!A.pausa));
  $('btn-salta').addEventListener('click', salta);
  $('btn-termina').addEventListener('click', termina);
  $('btn-piu').addEventListener('click', () => aggiungiRecupero(false));
  $('btn-si').addEventListener('click', () => { V.annullaDomanda(); rispostaDomanda('si'); });
  $('btn-no').addEventListener('click', () => { V.annullaDomanda(); rispostaDomanda('no'); });
  $('btn-torna').addEventListener('click', () => mostra('home'));

  $('diagnostica').addEventListener('toggle', () => { if ($('diagnostica').open) { V.ricaricaVoci(); disegnaDiagnostica(); } });
  $('diag-prova-voce').addEventListener('click', () => {
    V.sblocca();
    const prima = V.voce.attiva;
    V.impostaVoce(true);
    V.parla('Ciao! Sono la voce del tuo allenamento. Mi senti bene?', { interrompi: true });
    if (!prima) setTimeout(() => V.impostaVoce(pref.voce), 5000);
    setTimeout(disegnaDiagnostica, 400);
  });
  $('diag-prova-ascolto').addEventListener('click', provaAscolto);
  $('diag-copia').addEventListener('click', copiaDiagnostica);

  V.osserva(aggiornaAscoltoUI);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { if (schermo.voluto) schermoAcceso(true); }
    else if (A.attivo && !A.pausa) pausa(true, { muta: true });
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
