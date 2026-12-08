// I tre esercizi in grafica A («Figura con volume»), condivisi tra l'allenamento (app.js)
// e la pagina di confronto (stili.js, solo la lat machine).
// Le scene 3D: stili-scena.js (lat machine), scena-squat.js, scena-panca.js, tutte su scena-base.js;
// il disegno è in stili-disegno.js. Qui: aiuti SVG, i tre punti della prova A, i bollini numerati
// e un «disegno» che risponde ad aggiorna(d, sforzo, { muscoli }).
// Nessun testo che arrivi da fuori: nomi e numeri sono scritti nei moduli delle scene e vanno in textContent.

import { camera, GRUPPI_CORPO } from './scena-base.js';
import { ESTREMI, ESTREMI_SERIE, scena as scenaLat } from './stili-scena.js';
import * as Squat from './scena-squat.js';
import * as Panca from './scena-panca.js';
import { disegnaA, defsA } from './stili-disegno.js';

export const NS = 'http://www.w3.org/2000/svg';
export const el = (tag, attr = {}, padre) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, String(v));
  if (padre) padre.appendChild(e);
  return e;
};
export const testoSvg = (padre, x, y, contenuto, attr = {}) => {
  const t = el('text', { x, y, ...attr }, padre);
  t.textContent = contenuto;
  return t;
};
const f1 = (n) => Math.round(n * 10) / 10;

// I tre punti della direzione A nella pagina di confronto (fermo, perno, sbarra).
export function puntiA(over, anc) {
  // [ancora, numero, spostamento del bollino rispetto al punto]
  const voci = [[anc.fermo, '1', [24, -20]], [anc.perno, '2', [28, 8]], [anc.sbarra, '3', [-2, -24]]];
  for (const [[x, y], n, [dx, dy]] of voci) {
    const bx = x + dx, by = y + dy;
    const L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    el('path', { d: `M${f1(x + ux * 3)} ${f1(y + uy * 3)}L${f1(bx - ux * 9)} ${f1(by - uy * 9)}`, class: 'a-filo' }, over);
    el('circle', { cx: f1(x), cy: f1(y), r: 2.6, class: 'a-punto' }, over);
    el('circle', { cx: f1(bx), cy: f1(by), r: 11, class: 'a-alone' }, over);
    el('circle', { cx: f1(bx), cy: f1(by), r: 7.5, class: 'a-punto' }, over);
    testoSvg(over, f1(bx), f1(by + 3.4), n, { class: 'a-num', 'text-anchor': 'middle' });
  }
}

// Le sette parti della lat machine, in ordine di preparazione (chiave = ancora di stili-scena.js).
export const PARTI_LAT = [
  { chiave: 'fermo', nome: 'Fermo cosce', cosa: 'Regolalo finché ti blocca le cosce.' },
  { chiave: 'pacco', nome: 'Pacco pesi', cosa: 'Scegli un peso leggero per cominciare.' },
  { chiave: 'perno', nome: 'Perno', cosa: 'Infilalo fino in fondo sotto la piastra scelta.' },
  { chiave: 'sedile', nome: 'Sedile', cosa: 'Siediti in fondo, con i piedi ben a terra.' },
  { chiave: 'sbarra', nome: 'Sbarra', cosa: 'Prendila larga, con i palmi in avanti.' },
  { chiave: 'cavo', nome: 'Cavo', cosa: 'Deve scendere dritto, senza torcersi.' },
  { chiave: 'carrucola', nome: 'Carrucola', cosa: 'Mettiti sotto: il cavo scende davanti al viso.' },
];

// Le indicazioni numerate di «Prepara l'attrezzo», per esercizio.
export const PARTI = { lat: PARTI_LAT, squat: Squat.PARTI, panca: Panca.PARTI };

// ---------- Fili dei bollini: da che parte arrivano ----------

const dentro = (pt, poly) => {
  // Poligono convesso (inviluppo): il punto è dentro se sta dalla stessa parte di tutti i lati.
  let segno = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const c = (b[0] - a[0]) * (pt[1] - a[1]) - (b[1] - a[1]) * (pt[0] - a[0]);
    if (c === 0) continue;
    if (segno === 0) segno = Math.sign(c);
    else if (Math.sign(c) !== segno) return false;
  }
  return true;
};
const scatola2 = (poly) => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { poly, x0, y0, x1, y1 };
};
const coperto = (pt, forme) => forme.some((f) => pt[0] >= f.x0 && pt[0] <= f.x1 && pt[1] >= f.y0 && pt[1] <= f.y1 && dentro(pt, f.poly));

// Quanta parte del filo (dall'ancora al bordo del bollino) passa sopra le forme.
function lunghezzaCoperta(a, b, forme, inizio, fine) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  let c = 0;
  for (let d = inizio; d < L - fine; d += 2) if (coperto([a[0] + (dx * d) / L, a[1] + (dy * d) / L], forme)) c += 2;
  return c;
}

function formeDi(sc) {
  const corpo = [], attrezzo = [];
  for (const p of sc.prims) {
    if (p.tipo === 'ombra' || p.tipo === 'muscolo' || p.parte === 'muscolo') continue;
    const dest = GRUPPI_CORPO.has(p.gruppo) ? corpo : attrezzo;
    if (p.pts) dest.push(scatola2(p.pts));
    if (p.facce) for (const f of p.facce) dest.push(scatola2(f.pts));
  }
  return { corpo, attrezzo };
}

// Bollini numerati fissi in due colonne ai lati della scena; il filo segue la parte che si muove.
// I bollini restano fermi anche durante l'anteprima del gesto, così non si sovrappongono mai.
// La colonna di ogni parte si sceglie guardando il gesto intero: il filo deve arrivare dal lato libero,
// senza passare sopra la persona (e possibilmente nemmeno sull'attrezzo), e il bollino non deve coprirla.
export function disponiBollini(campioni, parti, { W, H, r = 11, x = { s: 50, d: W - 50 }, passo = 30 } = {}) {
  const forme = campioni.map(formeDi);
  const voci = parti.map((p, i) => {
    const anc = campioni.map((sc) => sc.ancore[p.chiave]);
    const y = anc.reduce((t, a) => t + a[1], 0) / anc.length;
    const xm = anc.reduce((t, a) => t + a[0], 0) / anc.length;
    // Costo di un bollino in (lato, y): filo sopra la persona, filo sopra l'attrezzo (pesa poco),
    // bollino che copre la persona (pesa molto), filo lungo o storto (pesa pochissimo).
    const costo = (lato, yb) => {
      const b = [x[lato], Math.max(r + 4, Math.min(H - r - 4, yb))];
      let c = 0;
      anc.forEach((a, k) => {
        c += lunghezzaCoperta(a, b, forme[k].corpo, 7, r + 4);
        c += 0.15 * lunghezzaCoperta(a, b, forme[k].attrezzo, 7, r + 4);
        for (let j = 0; j < 8; j++) {
          const ang = (j / 8) * Math.PI * 2;
          if (coperto([b[0] + Math.cos(ang) * (r + 3), b[1] + Math.sin(ang) * (r + 3)], forme[k].corpo)) c += 25;
        }
      });
      return c + Math.abs(b[0] - xm) * 0.02 + Math.abs(b[1] - y) * 0.12;
    };
    let lato = p.lato, yb = y, migliore = Infinity;
    for (const l of p.lato ? [p.lato] : ['s', 'd']) {
      for (let yc = r + 4; yc <= H - r - 4; yc += 12) {
        const c = costo(l, yc);
        if (c < migliore) { migliore = c; lato = l; yb = yc; }
      }
    }
    return { ...p, n: String(i + 1), y: yb, ya: y, lato };
  });
  for (const lato of ['s', 'd']) {
    // In colonna i bollini seguono l'ordine delle ancore dall'alto in basso: così i fili non si incrociano.
    const col = voci.filter((v) => v.lato === lato).sort((a, b) => a.ya - b.ya);
    // Distanza minima tra un bollino e l'altro: prima verso il basso, poi dentro il riquadro.
    for (let i = 1; i < col.length; i++) col[i].y = Math.max(col[i].y, col[i - 1].y + passo);
    const fondo = H - r - 4;
    if (col.length && col[col.length - 1].y > fondo) {
      col[col.length - 1].y = fondo;
      for (let i = col.length - 2; i >= 0; i--) col[i].y = Math.min(col[i].y, col[i + 1].y - passo);
    }
    for (const v of col) v.y = Math.max(r + 4, v.y);
  }
  return voci;
}

function bolliniA(over, campioni, parti, { W, H, r = 11, x = { s: 50, d: W - 50 }, passo = 30 } = {}) {
  const voci = disponiBollini(campioni, parti, { W, H, r, x, passo });
  const fili = voci.map((v) => {
    const bx = x[v.lato], by = v.y;
    const filo = el('path', { class: 'a-filo' }, over);
    const punto = el('circle', { r: 2.8, class: 'a-punto' }, over);
    el('circle', { cx: f1(bx), cy: f1(by), r: r + 4, class: 'a-alone' }, over);
    el('circle', { cx: f1(bx), cy: f1(by), r, class: 'a-punto' }, over);
    testoSvg(over, f1(bx), f1(by + 4.6), v.n, { class: 'a-num a-num-grande', 'text-anchor': 'middle' });
    return { v, bx, by, filo, punto };
  });
  return (anc) => {
    for (const { v, bx, by, filo, punto } of fili) {
      const [ax, ay] = anc[v.chiave];
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
      filo.setAttribute('d', `M${f1(ax + ux * 3.5)} ${f1(ay + uy * 3.5)}L${f1(bx - ux * (r + 4))} ${f1(by - uy * (r + 4))}`);
      punto.setAttribute('cx', f1(ax));
      punto.setAttribute('cy', f1(ay));
    }
  };
}

// Intensità dei muscoli (0..1) dalla posa di posaAlTempo: piena mentre tiri e nella pausa al petto,
// più bassa mentre risali piano.
export function intensitaLat(p) {
  if (p.fase === 0) return p.ferma ? 1 : 0.55 + 0.45 * p.d;
  return 0.35 + 0.4 * p.d;
}

// ---------- Le tre scene ----------
// inquadra(cam, modo, W, H, conParti): sceglie scala e centro. La lat usa i suoi punti estremi
// (macchina intera o solo la parte bassa); squat e panca si inquadrano sul gesto intero.
const TEMPI = [0, 0.25, 0.5, 0.75, 1];
const senzaOmbra = (p) => p.tipo !== 'ombra';
const SCENE = {
  lat: {
    camera: {}, scena: scenaLat, sfuma: true, colonne: 50,
    inquadra: (cam, modo, W, H, conParti) => (modo === 'serie' && !conParti
      ? cam.adatta(ESTREMI_SERIE, W, H, [4, 12, 6, 12])
      : cam.adatta(ESTREMI, W, H, [10, 14, 6, 14])),
  },
  squat: {
    camera: Squat.CAMERA, scena: Squat.scena, colonne: 26,
    inquadra: (cam, modo, W, H, conParti) => cam.adattaScena((t) => Squat.scena(t, cam).prims, TEMPI, W, H,
      conParti ? [12, 44, 8, 44] : [8, 10, 6, 10],
      conParti ? senzaOmbra : (p) => p.tipo !== 'ombra' && p.gruppo !== 'tappetino'),
  },
  panca: {
    camera: Panca.CAMERA, scena: Panca.scena, colonne: 26,
    inquadra: (cam, modo, W, H, conParti) => cam.adattaScena((t) => Panca.scena(t, cam).prims, TEMPI, W, H,
      conParti ? [10, 30, 6, 30] : [8, 8, 6, 8], senzaOmbra),
  },
};

let progressivo = 0;

// modo 'prepara': scena intera, con i bollini se si passano le parti.
// modo 'serie': inquadratura sul gesto; nella lat la cima della torre sfuma.
// rapporto = altezza / larghezza del riquadro in cui finirà il disegno: la scena lo riempie.
// Restituisce { aggiorna(d, sforzo, { muscoli }) }: d = 0 posizione di partenza, 1 fine della prima fase.
export function creaScenaA(svg, idEs, { modo = 'serie', parti = null, rapporto = 1.08 } = {}) {
  const conf = SCENE[idEs];
  const W = 360, H = Math.round(W * Math.min(1.7, Math.max(0.7, rapporto)));
  const id = `a${progressivo++}`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  while (svg.firstChild) svg.firstChild.remove();
  const cam = camera(conf.camera);
  conf.inquadra(cam, modo, W, H, !!parti);

  const defs = el('defs', {}, svg);
  defs.innerHTML = defsA(id); // solo il filtro del bagliore, scritto in stili-disegno.js
  let radice = svg;
  if (modo === 'serie' && conf.sfuma) {
    // Sfumatura in alto, in coordinate della scena: quello che esce sopra il riquadro non si vede.
    const grad = el('linearGradient', { id: `${id}sf`, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 0, y2: 60 }, defs);
    el('stop', { offset: 0, 'stop-color': '#fff', 'stop-opacity': 0 }, grad);
    el('stop', { offset: 1, 'stop-color': '#fff', 'stop-opacity': 1 }, grad);
    const maschera = el('mask', { id: `${id}m`, maskUnits: 'userSpaceOnUse', x: -400, y: -400, width: W + 800, height: H + 800 }, defs);
    el('rect', { x: -400, y: 0, width: W + 800, height: H + 400, fill: `url(#${id}sf)` }, maschera);
    radice = el('g', { mask: `url(#${id}m)` }, svg);
  }
  const strato = el('g', { class: 'disegno' }, radice);
  const over = el('g', { class: 'sopra' }, svg);
  const bollini = parti
    ? bolliniA(over, [0, 0.25, 0.5, 0.75, 1].map((t) => conf.scena(t, cam)), parti, { W, H, x: { s: conf.colonne, d: W - conf.colonne } })
    : null;

  let ultimo = '';
  function aggiorna(d, sforzo = 0.6, { muscoli = true } = {}) {
    const t = Math.max(0, Math.min(1, d));
    const chiave = `${t.toFixed(4)}|${sforzo.toFixed(3)}|${muscoli}`;
    if (chiave === ultimo) return;
    ultimo = chiave;
    const sc = conf.scena(t, cam);
    strato.innerHTML = disegnaA(sc.prims, { id, intensita: sforzo, muscoli }); // markup fatto solo di numeri e colori
    if (bollini) bollini(sc.ancore);
  }
  aggiorna(0, 0.6, { muscoli: !parti });
  return { aggiorna, id: idEs, modo };
}
