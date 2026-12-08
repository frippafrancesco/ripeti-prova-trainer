// Lat machine in grafica A («Figura con volume»), condivisa tra l'allenamento (app.js)
// e la pagina di confronto (stili.js). La scena 3D è in stili-scena.js, il disegno in stili-disegno.js.
// Qui: aiuti SVG, i tre punti della prova A, i bollini numerati sulle parti dell'attrezzo
// e un «disegno» con la stessa interfaccia di creaFigura (aggiorna(d, sforzo)).
// Nessun testo che arrivi da fuori: nomi e numeri sono scritti in questo file e vanno in textContent.

import { camera, ESTREMI, ESTREMI_SERIE, scena } from './stili-scena.js';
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

// Le sette parti che l'illustrazione tecnica (B) etichetta, in ordine di preparazione.
// chiave = ancora di stili-scena.js; lato = colonna dei bollini (s sinistra, d destra).
export const PARTI_LAT = [
  { chiave: 'fermo', nome: 'Fermo cosce', cosa: 'Regolalo finché ti blocca le cosce.', lato: 'd' },
  { chiave: 'pacco', nome: 'Pacco pesi', cosa: 'Scegli un peso leggero per cominciare.', lato: 's' },
  { chiave: 'perno', nome: 'Perno', cosa: 'Infilalo fino in fondo sotto la piastra scelta.', lato: 's' },
  { chiave: 'sedile', nome: 'Sedile', cosa: 'Siediti in fondo, con i piedi ben a terra.', lato: 'd' },
  { chiave: 'sbarra', nome: 'Sbarra', cosa: 'Prendila larga, con i palmi in avanti.', lato: 's' },
  { chiave: 'cavo', nome: 'Cavo', cosa: 'Deve scendere dritto, senza torcersi.', lato: 'd' },
  { chiave: 'carrucola', nome: 'Carrucola', cosa: 'Mettiti sotto: il cavo scende davanti al viso.', lato: 'd' },
];

// Bollini numerati fissi in due colonne ai lati della scena; il filo segue la parte che si muove.
// I bollini restano fermi anche durante l'anteprima del gesto, così non si sovrappongono mai.
function bolliniA(over, ancore0, ancore1, parti, { W, H, r = 11, x = { s: 50, d: W - 50 }, passo = 30 } = {}) {
  const voci = parti.map((p, i) => {
    const a0 = ancore0[p.chiave], a1 = ancore1[p.chiave];
    return { ...p, n: String(i + 1), y: (a0[1] + a1[1]) / 2 };
  });
  for (const lato of ['s', 'd']) {
    const col = voci.filter((v) => v.lato === lato).sort((a, b) => a.y - b.y);
    // Distanza minima tra un bollino e l'altro: prima verso il basso, poi dentro il riquadro.
    for (let i = 1; i < col.length; i++) col[i].y = Math.max(col[i].y, col[i - 1].y + passo);
    const fondo = H - r - 4;
    if (col.length && col[col.length - 1].y > fondo) {
      col[col.length - 1].y = fondo;
      for (let i = col.length - 2; i >= 0; i--) col[i].y = Math.min(col[i].y, col[i + 1].y - passo);
    }
    for (const v of col) v.y = Math.max(r + 4, v.y);
  }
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

let progressivo = 0;

// modo 'prepara': macchina intera, con i bollini se si passano le parti.
// modo 'serie': inquadratura più stretta sulla persona; la cima della torre sfuma.
// Restituisce { aggiorna(d, sforzo, { muscoli }) } come creaFigura: d = 0 braccia in alto, 1 sbarra al petto.
export function creaScenaLat(svg, { modo = 'serie', parti = null } = {}) {
  const W = 360, H = modo === 'serie' ? 390 : 380;
  const id = `la${progressivo++}`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  while (svg.firstChild) svg.firstChild.remove();
  const margini = modo === 'serie' ? [4, 12, 6, 12] : [10, 14, 6, 14];
  const cam = camera().adatta(modo === 'serie' ? ESTREMI_SERIE : ESTREMI, W, H, margini);

  const defs = el('defs', {}, svg);
  defs.innerHTML = defsA(id); // solo il filtro del bagliore, scritto in stili-disegno.js
  let radice = svg;
  if (modo === 'serie') {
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
  const bollini = parti ? bolliniA(over, scena(0, cam).ancore, scena(1, cam).ancore, parti, { W, H }) : null;

  let ultimo = '';
  function aggiorna(d, sforzo = 0.6, { muscoli = true } = {}) {
    const t = Math.max(0, Math.min(1, d));
    const chiave = `${t.toFixed(4)}|${sforzo.toFixed(3)}|${muscoli}`;
    if (chiave === ultimo) return;
    ultimo = chiave;
    const sc = scena(t, cam);
    strato.innerHTML = disegnaA(sc.prims, { id, intensita: sforzo, muscoli }); // markup fatto solo di numeri e colori
    if (bollini) bollini(sc.ancore);
  }
  aggiorna(0, 0.6, { muscoli: !parti });
  return { aggiorna, id: 'lat', modo };
}
