// Voce che parla (clip registrate, con la sintesi di sistema come riserva)
// e voce che ascolta (SpeechRecognition).
// Regola centrale dell'ascolto: il microfono resta acceso anche mentre l'app parla; quello che
// arriva mentre parla (e subito dopo, e se somiglia a quello che ha appena detto) viene scartato.
// Nessuna di queste funzioni è indispensabile: se il browser non le ha, l'allenamento va avanti con i pulsanti.

import { FRASI } from './frasi.js';

const synth = 'speechSynthesis' in globalThis ? globalThis.speechSynthesis : null;
const Utter = globalThis.SpeechSynthesisUtterance || null;
// Comandi vocali accantonati (8 dicembre 2026): saranno un servizio aggiuntivo.
// Con false il riconoscimento non parte mai e il browser non chiede il permesso del microfono.
// Per riaccenderlo: true, e rimettere in index.html/app.js l'interruttore e la riga di stato.
export const MICROFONO_ATTIVO = false;
const SR = MICROFONO_ATTIVO ? (globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null) : null;

const osservatori = new Set();
export function osserva(fn) { osservatori.add(fn); return () => osservatori.delete(fn); }
function notifica() { for (const fn of osservatori) { try { fn(); } catch { /* un osservatore rotto non ferma gli altri */ } } }

const ora = () => {
  const d = new Date();
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}.${p(d.getMilliseconds(), 3)}`;
};

// ---------- Voce che parla ----------

export const voce = {
  sintesi: !!(synth && Utter),
  disponibile: !!(synth && Utter) || typeof Audio !== 'undefined',
  attiva: true,
  parlando: false,
  fineParlato: 0,
  vociItaliane: [],
  scelta: null,
  ultimaChiave: '',
  ultimaVia: '', // 'clip' o 'sintesi'
};

// Clip registrate: audio/elenco.json contiene le chiavi per cui esiste audio/<chiave>.mp3.
export const clip = { chiavi: new Set(), caricato: false };
try {
  fetch(new URL('audio/elenco.json', import.meta.url), { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : []))
    .then((a) => { if (Array.isArray(a)) for (const k of a) clip.chiavi.add(String(k)); })
    .catch(() => { /* senza elenco, parla la sintesi */ })
    .finally(() => { clip.caricato = true; notifica(); });
} catch { clip.caricato = true; }

const audio = typeof Audio !== 'undefined' ? new Audio() : null;
if (audio) { audio.preload = 'auto'; audio.setAttribute('playsinline', ''); }
// WAV vuoto: serve a «sbloccare» l'elemento audio dentro il primo tocco, come vuole iOS.
const SILENZIO = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';

function caricaVoci() {
  if (!synth) return;
  let tutte = [];
  try { tutte = synth.getVoices() || []; } catch { tutte = []; }
  voce.vociItaliane = tutte.filter((v) => /^it([-_]|$)/i.test(v.lang || ''));
  // Le voci «giocattolo» di Apple (Eddy, Flo, Grandma, Rocko…) suonano robotiche: vanno in fondo.
  const giocattolo = /\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|nonna|nonno)\b/i;
  const punti = (v) => (/^it[-_]IT$/i.test(v.lang) ? 4 : 0)
    + (/premium|enhanced|migliorata|siri/i.test(v.name) ? 10 : 0)
    + (/neural|natural|avanzat/i.test(v.name) ? 3 : 0)
    + (/alice|federica|luca|paola|emma|google/i.test(v.name) ? 2 : 0)
    + (v.localService ? 1 : 0)
    - (giocattolo.test(v.name) ? 10 : 0);
  voce.scelta = voce.vociItaliane.slice().sort((a, b) => punti(b) - punti(a))[0] || null;
  notifica();
}
if (synth) {
  caricaVoci();
  if (synth.addEventListener) synth.addEventListener('voiceschanged', caricaVoci);
  else synth.onvoiceschanged = caricaVoci;
}
export function ricaricaVoci() { caricaVoci(); }

// Da chiamare dentro un tocco: su iPhone voce e clip partono solo dopo un gesto dell'utente.
export function sblocca() {
  if (audio) {
    try {
      audio.src = SILENZIO;
      const p = audio.play();
      if (p && p.catch) p.catch(() => { /* pazienza */ });
    } catch { /* niente */ }
  }
  if (!synth || !Utter) return;
  try {
    caricaVoci();
    const u = new Utter(' ');
    u.volume = 0;
    u.lang = 'it-IT';
    synth.speak(u);
  } catch { /* niente voce: pazienza */ }
}

// Una sola frase alla volta: la nuova interrompe la precedente.
let corrente = null;
let ultimeParole = new Set();

const SENZA_ACCENTI = /[̀-ͯ]/g;
function parole(t) {
  return String(t).toLowerCase().normalize('NFD').replace(SENZA_ACCENTI, '')
    .replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
}

function chiudi(me) {
  if (me.chiuso) return;
  me.chiuso = true;
  clearTimeout(me.t);
  if (corrente === me) {
    corrente = null;
    voce.parlando = false;
    voce.fineParlato = Date.now();
    notifica();
  }
  me.risolvi();
}

function interrompi() {
  const c = corrente;
  if (!c) return;
  if (audio) { try { audio.onended = null; audio.onerror = null; audio.pause(); } catch { /* niente */ } }
  if (synth) { try { synth.cancel(); } catch { /* niente */ } }
  chiudi(c);
}

function viaSintesi(me, testo) {
  if (me.chiuso || corrente !== me) return;
  voce.ultimaVia = 'sintesi';
  if (!voce.sintesi) { chiudi(me); return; }
  try {
    const u = new Utter(testo);
    u.lang = 'it-IT';
    if (voce.scelta) u.voice = voce.scelta;
    u.rate = 1;
    u.pitch = 1;
    clearTimeout(me.t);
    // Rete di sicurezza: alcuni browser non mandano «end». Prima dell'inizio aspetto di più.
    me.t = setTimeout(() => chiudi(me), 12000);
    u.onstart = () => { clearTimeout(me.t); me.t = setTimeout(() => chiudi(me), 1500 + testo.length * 110); };
    u.onend = () => chiudi(me);
    u.onerror = () => chiudi(me);
    if (synth.paused) synth.resume();
    synth.speak(u);
  } catch { chiudi(me); }
}

function viaClip(me, chiave, testo) {
  voce.ultimaVia = 'clip';
  clearTimeout(me.t);
  me.t = setTimeout(() => chiudi(me), 20000);
  const riserva = () => {
    if (me.chiuso || corrente !== me) return;
    audio.onended = null; audio.onerror = null;
    viaSintesi(me, testo);
  };
  audio.onended = () => chiudi(me);
  audio.onerror = riserva;
  try {
    audio.src = new URL(`audio/${chiave}.mp3`, import.meta.url).href;
    const p = audio.play();
    if (p && p.catch) p.catch(riserva);
  } catch { riserva(); }
}

// parla('n3'): la chiave sta in frasi.js. Restituisce una promessa che si risolve a fine frase
// (anche se la frase viene interrotta da un'altra).
export function parla(chiave) {
  const testo = FRASI[chiave];
  if (!testo) { console.warn('Frase sconosciuta:', chiave); return Promise.resolve(); }
  if (!voce.attiva || !voce.disponibile) return Promise.resolve();
  interrompi();
  return new Promise((risolvi) => {
    const me = { chiave, risolvi, t: 0, chiuso: false };
    corrente = me;
    voce.parlando = true;
    voce.ultimaChiave = chiave;
    ultimeParole = new Set(parole(testo));
    notifica();
    if (audio && clip.chiavi.has(chiave)) viaClip(me, chiave, testo);
    else viaSintesi(me, testo);
  });
}

export function silenzio() { interrompi(); }

export function impostaVoce(attiva) {
  voce.attiva = !!attiva;
  if (!voce.attiva) silenzio();
  notifica();
}

// ---------- Voce che ascolta ----------

export const ascolto = {
  disponibile: !!SR,
  nome: !SR ? '' : globalThis.SpeechRecognition ? 'SpeechRecognition' : 'webkitSpeechRecognition',
  voluto: false,
  attivo: false,
  bloccato: false, // permesso negato o microfono non disponibile
  serveTocco: false, // il riavvio da solo non funziona: serve un tocco
  errore: '',
  parziale: '',
  ultimaFrase: '',
  registro: [], // gli ultimi eventi, il più recente per primo
};

const REGISTRO_MAX = 30;
const ANTIRIMBALZO = 1500;
const CODA_ECO = 500;
const ATTESE = [300, 1000, 3000];

let rec = null;
let gestore = null;
let sessione = 0;
let tentativi = 0;
let timerRiavvio = 0;
let avvioT = 0;
let ultimoCambio = Date.now();
const gestiti = new Set();
const ultimoComando = {};

function registra(tipo, testo = '', chiave = '') {
  const prima = ascolto.registro[0];
  if (chiave && prima && prima.chiave === chiave && prima.tipo === tipo) {
    prima.testo = testo;
    prima.ora = ora();
    return;
  }
  ascolto.registro.unshift({ ora: ora(), tipo, testo, chiave });
  if (ascolto.registro.length > REGISTRO_MAX) ascolto.registro.length = REGISTRO_MAX;
}
export function righeRegistro() {
  return ascolto.registro.map((r) => `${r.ora} ${r.tipo}${r.testo ? ' ' + r.testo : ''}`);
}

const PAROLE = {
  pausa: ['pausa', 'fermati', 'ferma', 'stop', 'aspetta'],
  riprendi: ['riprendi', 'continua', 'riparti'],
  via: ['pronto', 'pronta', 'inizia', 'comincia', 'via', 'vai', 'partiamo'],
  avanti: ['avanti', 'salta', 'prossimo'],
};
const COMANDI = new Set(Object.values(PAROLE).flat());

function interpreta(alternative) {
  for (const t of alternative) {
    const w = parole(t);
    for (const c of ['pausa', 'riprendi', 'via', 'avanti']) if (w.some((x) => PAROLE[c].includes(x))) return c;
  }
  return null;
}

// Somiglia a quello che l'app ha appena detto? Le parole dei comandi non contano: «pronto»
// compare anche nelle frasi dell'app, ma se lo dici tu dopo la fine deve passare.
function eco(w) {
  return w.some((x) => x.length >= 3 && !COMANDI.has(x) && ultimeParole.has(x));
}

function crea() {
  rec = new SR();
  const mio = rec;
  rec.lang = 'it-IT';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 3;
  rec.onstart = () => {
    if (rec !== mio) return;
    ascolto.attivo = true;
    ascolto.bloccato = false;
    ascolto.serveTocco = false;
    avvioT = Date.now();
    ultimoCambio = avvioT;
    sessione++;
    gestiti.clear();
    registra('start');
    notifica();
  };
  rec.onerror = (e) => {
    if (rec !== mio) return;
    const c = (e && e.error) || 'sconosciuto';
    registra('error', c);
    if (c === 'aborted' || c === 'no-speech') { notifica(); return; }
    ascolto.errore = c;
    if (c === 'not-allowed' || c === 'service-not-allowed' || c === 'audio-capture') {
      ascolto.bloccato = true;
      ascolto.serveTocco = true;
    }
    notifica();
  };
  rec.onend = () => {
    if (rec !== mio) return;
    ascolto.attivo = false;
    ascolto.parziale = '';
    ultimoCambio = Date.now();
    registra('end');
    // Una sessione che è durata un po' era sana: ricomincio da attese brevi.
    if (avvioT && Date.now() - avvioT > 4000) tentativi = 0;
    avvioT = 0;
    notifica();
    programma();
  };
  rec.onresult = risultati;
}

function risultati(e) {
  for (let i = e.resultIndex; i < e.results.length; i++) {
    const r = e.results[i];
    const alt = [];
    for (let j = 0; j < r.length; j++) alt.push((r[j] && r[j].transcript) || '');
    const testo = (alt[0] || '').trim();
    if (!testo) continue;
    const seg = sessione + ':' + i;
    const w = parole(testo);
    // Mentre l'app parla, e subito dopo, quello che arriva è quasi sempre la sua voce.
    if (voce.parlando || Date.now() - voce.fineParlato < CODA_ECO) { registra('scartato', `${testo} (sto parlando)`, 's' + seg); continue; }
    if (eco(w)) { registra('scartato', `${testo} (eco)`, 's' + seg); continue; }
    tentativi = 0;
    registra('result', (r.isFinal ? '' : '~') + testo, 'r' + seg);
    ascolto.parziale = testo;
    ascolto.ultimaFrase = testo;
    const c = interpreta(alt);
    if (!c) continue;
    const k = seg + ':' + c;
    if (gestiti.has(k)) continue; // lo stesso comando nella stessa frase (provvisoria e finale)
    gestiti.add(k);
    const adesso = Date.now();
    if (ultimoComando[c] && adesso - ultimoComando[c] < ANTIRIMBALZO) continue;
    ultimoComando[c] = adesso;
    registra('comando', c);
    if (gestore) { try { gestore(c, testo); } catch { /* niente */ } }
  }
  notifica();
}

function programma() {
  clearTimeout(timerRiavvio);
  if (!ascolto.voluto || ascolto.bloccato || ascolto.attivo) return;
  const attesa = ATTESE[Math.min(tentativi, ATTESE.length - 1)];
  tentativi++;
  if (tentativi > ATTESE.length && !ascolto.serveTocco) { ascolto.serveTocco = true; notifica(); }
  timerRiavvio = setTimeout(() => avviaOra(false), attesa);
}

function avviaOra(daTocco) {
  clearTimeout(timerRiavvio);
  if (!rec || !ascolto.voluto || ascolto.attivo) return;
  if (ascolto.bloccato && !daTocco) return;
  try {
    rec.start();
  } catch (err) {
    const nome = (err && err.name) || String(err);
    if (nome === 'InvalidStateError') return; // era già partito: aspetto onstart
    registra('error', 'start ' + nome);
    ascolto.serveTocco = true;
    notifica();
    if (!daTocco) programma();
  }
}

function scarta() {
  if (!rec) return;
  const vecchio = rec;
  rec = null;
  vecchio.onstart = vecchio.onerror = vecchio.onend = vecchio.onresult = null;
  try { vecchio.abort(); } catch { /* niente */ }
}

// Va chiamata dentro un tocco: iOS lascia (ri)partire il riconoscimento solo così.
// Se è già attivo non fa niente; se non lo è, lo riavvia da capo.
export function avviaAscolto(fn) {
  if (!SR) { registra('error', 'riconoscimento assente'); notifica(); return false; }
  if (fn) gestore = fn;
  ascolto.voluto = true;
  ascolto.bloccato = false;
  ascolto.serveTocco = false;
  tentativi = 0;
  ultimoCambio = Date.now();
  clearTimeout(timerRiavvio);
  try {
    if (!ascolto.attivo) {
      if (rec) scarta();
      crea();
      avviaOra(true);
    }
  } catch (err) {
    registra('error', 'creazione ' + ((err && err.name) || err));
    ascolto.serveTocco = true;
    ascolto.bloccato = true;
    notifica();
    return false;
  }
  notifica();
  return true;
}

export function fermaAscolto() {
  ascolto.voluto = false;
  ascolto.serveTocco = false;
  clearTimeout(timerRiavvio);
  if (rec && ascolto.attivo) { try { rec.abort(); } catch { /* niente */ } }
  notifica();
}

// Se il microfono voluto resta spento per troppo, serve un tocco per ripartire.
setInterval(() => {
  if (!ascolto.voluto || ascolto.bloccato || ascolto.attivo || ascolto.serveTocco) return;
  if (Date.now() - ultimoCambio > 6000) { ascolto.serveTocco = true; notifica(); }
}, 1000);
