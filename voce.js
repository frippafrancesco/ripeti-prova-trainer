// Voce che parla (speechSynthesis) e voce che ascolta (SpeechRecognition).
// Regola centrale: mentre l'app parla l'ascolto è sospeso, così non sente se stessa;
// riparte da solo quando la voce tace. Nessuna di queste funzioni è indispensabile:
// se il browser non le ha, l'allenamento va avanti con i pulsanti.

const synth = 'speechSynthesis' in globalThis ? globalThis.speechSynthesis : null;
const Utter = globalThis.SpeechSynthesisUtterance || null;
const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null;

const osservatori = new Set();
export function osserva(fn) { osservatori.add(fn); return () => osservatori.delete(fn); }
function notifica() { for (const fn of osservatori) { try { fn(); } catch { /* un osservatore rotto non ferma gli altri */ } } }

// ---------- Voce che parla ----------

export const voce = {
  disponibile: !!(synth && Utter),
  attiva: true,
  parlando: false,
  fineParlato: 0,
  vociItaliane: [],
  scelta: null,
};

function caricaVoci() {
  if (!synth) return;
  let tutte = [];
  try { tutte = synth.getVoices() || []; } catch { tutte = []; }
  voce.vociItaliane = tutte.filter((v) => /^it([-_]|$)/i.test(v.lang || ''));
  // Le voci «giocattolo» di Apple (Eddy, Flo, Grandma, Rocko…) suonano robotiche: vanno in fondo.
  const giocattolo = /\b(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|nonna|nonno)\b/i;
  const punti = (v) => (/^it[-_]IT$/i.test(v.lang) ? 4 : 0)
    + (/enhanced|premium|avanzat|migliorat|neural|natural/i.test(v.name) ? 3 : 0)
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

// Da chiamare dentro un tocco: su iPhone la voce parte solo dopo un gesto dell'utente.
export function sblocca() {
  if (!voce.disponibile) return;
  try {
    caricaVoci();
    const u = new Utter(' ');
    u.volume = 0;
    u.lang = 'it-IT';
    synth.speak(u);
  } catch { /* niente voce: pazienza */ }
}

const inCorso = new Set();

function aggiornaParlato() {
  const p = inCorso.size > 0;
  if (p === voce.parlando) return;
  voce.parlando = p;
  if (p) sospendiAscolto();
  else { voce.fineParlato = Date.now(); riprendiAscolto(); }
  notifica();
}

// interrompi: taglia quello che sta dicendo (per conti a tempo). Altrimenti si mette in coda.
export function parla(testo, { interrompi = false } = {}) {
  if (!voce.disponibile || !voce.attiva || !testo) return;
  try {
    if (interrompi && (synth.speaking || synth.pending)) {
      synth.cancel();
      for (const vecchia of inCorso) clearTimeout(vecchia._t);
      inCorso.clear();
    }
    const u = new Utter(String(testo));
    u.lang = 'it-IT';
    if (voce.scelta) u.voice = voce.scelta;
    u.rate = 1.03;
    const chiudi = () => {
      if (!inCorso.has(u)) return;
      inCorso.delete(u);
      clearTimeout(u._t);
      aggiornaParlato();
    };
    // Rete di sicurezza: alcuni browser non mandano «end». Prima dell'inizio aspetto di più.
    u.onstart = () => { clearTimeout(u._t); u._t = setTimeout(chiudi, 1200 + String(testo).length * 100); };
    u.onend = chiudi;
    u.onerror = chiudi;
    u._t = setTimeout(chiudi, 12000);
    inCorso.add(u);
    aggiornaParlato();
    if (synth.paused) synth.resume();
    synth.speak(u);
  } catch { /* la voce non è mai indispensabile */ }
}

export function silenzio() {
  if (!synth) return;
  try { synth.cancel(); } catch { /* niente */ }
  for (const u of inCorso) clearTimeout(u._t);
  inCorso.clear();
  aggiornaParlato();
}

export function impostaVoce(attiva) {
  voce.attiva = !!attiva;
  if (!voce.attiva) silenzio();
  notifica();
}

// ---------- Voce che ascolta ----------

export const ascolto = {
  disponibile: !!SR,
  nome: globalThis.SpeechRecognition ? 'SpeechRecognition' : globalThis.webkitSpeechRecognition ? 'webkitSpeechRecognition' : '',
  voluto: false,
  attivo: false,
  bloccato: false,
  errore: '',
  modo: 'comandi',
  parziale: '',
  ultimaFrase: '',
  ultimoEsito: 'Nessun tentativo',
  esiti: [],
};

let rec = null;
let sessione = 0;
const gestiti = new Set();
let timerRiavvio = 0;
let gestore = null;
let domanda = null;
let errori = 0;

function esito(t) {
  const ora = new Date().toLocaleTimeString('it-IT');
  ascolto.ultimoEsito = `${t} (${ora})`;
  ascolto.esiti.unshift(ascolto.ultimoEsito);
  if (ascolto.esiti.length > 6) ascolto.esiti.length = 6;
}

const PAROLE = {
  pausa: ['pausa', 'fermati', 'ferma', 'stop', 'aspetta'],
  riprendi: ['riprendi', 'continua', 'vai', 'riparti'],
  avanti: ['avanti', 'salta', 'prossimo'],
  si: ['si', 'certo', 'ok', 'okay', 'volentieri', 'magari'],
  no: ['no'],
};

function parole(t) {
  return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);
}

function interpreta(alternative) {
  for (const t of alternative) {
    const w = parole(t);
    if (domanda) {
      const iSi = w.findIndex((x) => PAROLE.si.includes(x));
      const iNo = w.findIndex((x) => PAROLE.no.includes(x));
      if (iSi >= 0 && (iNo < 0 || iSi < iNo)) return 'si';
      if (iNo >= 0) return 'no';
    }
    for (const c of ['pausa', 'riprendi', 'avanti']) if (w.some((x) => PAROLE[c].includes(x))) return c;
  }
  return null;
}

function crea() {
  rec = new SR();
  rec.lang = 'it-IT';
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 3;
  rec.onstart = () => {
    ascolto.attivo = true;
    errori = 0;
    sessione++;
    esito('Ascolto avviato');
    notifica();
  };
  rec.onerror = (e) => {
    const c = (e && e.error) || 'sconosciuto';
    if (c === 'aborted') return; // lo interrompo io quando parlo
    if (c === 'no-speech') { esito('Nessuna voce sentita (no-speech)'); notifica(); return; }
    ascolto.errore = c;
    esito('Errore: ' + c);
    if (c === 'not-allowed' || c === 'service-not-allowed' || c === 'audio-capture') {
      ascolto.bloccato = true;
      ascolto.voluto = false;
    } else {
      errori++;
    }
    notifica();
  };
  rec.onend = () => {
    ascolto.attivo = false;
    ascolto.parziale = '';
    notifica();
    programma();
  };
  rec.onresult = risultati;
}

function risultati(e) {
  // Eco: quello che arriva mentre parlo, o subito dopo, è probabilmente la mia voce.
  if (voce.parlando || Date.now() - voce.fineParlato < 400) return;
  for (let i = e.resultIndex; i < e.results.length; i++) {
    const r = e.results[i];
    const alt = [];
    for (let j = 0; j < r.length; j++) alt.push((r[j] && r[j].transcript) || '');
    const testo = (alt[0] || '').trim();
    if (!testo) continue;
    ascolto.parziale = testo;
    if (r.isFinal) { ascolto.ultimaFrase = testo; esito('Capito: «' + testo + '»'); }
    const chiave = sessione + ':' + i;
    if (gestiti.has(chiave)) continue;
    const c = interpreta(alt);
    if (!c) continue;
    gestiti.add(chiave);
    ascolto.ultimaFrase = testo;
    if (c === 'si' || c === 'no') { if (domanda) chiudiDomanda(c); continue; }
    if (gestore) { try { gestore(c, testo); } catch { /* niente */ } }
  }
  notifica();
}

function programma(ms) {
  clearTimeout(timerRiavvio);
  if (!ascolto.voluto || ascolto.bloccato || voce.parlando || ascolto.attivo) return;
  if (errori > 6) {
    ascolto.voluto = false;
    esito('Troppi errori di fila: ascolto fermato');
    notifica();
    return;
  }
  const attesa = ms != null ? ms : errori ? Math.min(5000, 400 * 2 ** errori) : 250;
  timerRiavvio = setTimeout(avviaOra, attesa);
}

function avviaOra() {
  clearTimeout(timerRiavvio);
  if (!rec || !ascolto.voluto || ascolto.bloccato || voce.parlando || ascolto.attivo) return;
  try {
    rec.start();
    ascolto.attivo = true;
  } catch (err) {
    const nome = (err && err.name) || String(err);
    if (nome === 'InvalidStateError') ascolto.attivo = true; // era già partito
    else { esito('Avvio rifiutato: ' + nome); errori++; programma(); }
  }
  notifica();
}

function sospendiAscolto() {
  clearTimeout(timerRiavvio);
  if (rec && ascolto.attivo) { try { rec.abort(); } catch { /* niente */ } }
}

function riprendiAscolto() {
  if (domanda && !domanda.timer) domanda.timer = setTimeout(() => chiudiDomanda(null), domanda.ms);
  programma(350);
}

// Va chiamata da un tocco la prima volta (permesso del microfono).
export function avviaAscolto(fn) {
  if (!SR) { esito('Riconoscimento vocale non presente in questo browser'); notifica(); return false; }
  gestore = fn || null;
  if (!rec) {
    try { crea(); } catch (err) { esito('Impossibile creare il riconoscimento: ' + ((err && err.name) || err)); notifica(); return false; }
  }
  ascolto.voluto = true;
  ascolto.bloccato = false;
  ascolto.errore = '';
  errori = 0;
  if (voce.parlando) { notifica(); return true; }
  avviaOra();
  return true;
}

export function fermaAscolto() {
  ascolto.voluto = false;
  clearTimeout(timerRiavvio);
  annullaDomanda();
  if (rec && ascolto.attivo) { try { rec.abort(); } catch { /* niente */ } }
  notifica();
}

// Domanda sì/no: la risposta arriva a cb('si' | 'no' | null). Il tempo parte quando la voce tace.
export function chiedi(cb, ms = 8000) {
  annullaDomanda();
  domanda = { cb, ms, timer: 0 };
  ascolto.modo = 'domanda';
  if (!voce.parlando) domanda.timer = setTimeout(() => chiudiDomanda(null), ms);
  notifica();
}

function chiudiDomanda(r) {
  const d = domanda;
  if (!d) return;
  domanda = null;
  ascolto.modo = 'comandi';
  clearTimeout(d.timer);
  try { d.cb(r); } catch { /* niente */ }
  notifica();
}

export function annullaDomanda() {
  if (!domanda) return;
  clearTimeout(domanda.timer);
  domanda = null;
  ascolto.modo = 'comandi';
}
