// Pagina di confronto: monta le sei schermate finte e anima le tre "Serie in corso".
import { camera, ESTREMI, ESTREMI_SERIE, scena, fase, percorsi } from './stili-scena.js';
import { disegnaA, defsA, disegnaB, disegnaC, spezzata } from './stili-disegno.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attr = {}, padre) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, String(v));
  if (padre) padre.appendChild(e);
  return e;
};
const testo = (padre, x, y, contenuto, attr = {}) => {
  const t = el('text', { x, y, ...attr }, padre);
  t.textContent = contenuto;
  return t;
};
const f1 = (n) => Math.round(n * 10) / 10;

const parametri = new URLSearchParams(location.search);
const forzato = parametri.get('muovi') === '1';
const ridotto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let inMoto = forzato || !ridotto;

// Stessa inquadratura per le tre direzioni; B lascia spazio ai lati per le etichette.
const MARGINI = {
  a: { prepara: [14, 14, 8, 14], serie: [0, 12, 34, 12] },
  b: { prepara: [16, 58, 8, 58], serie: [0, 40, 34, 40] },
  c: { prepara: [14, 14, 8, 14], serie: [0, 12, 34, 12] },
};

function nuovaCamera(svg, tema, tipo) {
  const [, , W, H] = svg.getAttribute('viewBox').split(' ').map(Number);
  return camera().adatta(tipo === 'serie' ? ESTREMI_SERIE : ESTREMI, W, H, MARGINI[tema][tipo]);
}

const disegna = {
  a: (prims, ctx) => disegnaA(prims, ctx),
  b: (prims, ctx) => disegnaB(prims, ctx),
  c: (prims, ctx) => disegnaC(prims, ctx),
};

// ---------- Sovrapposizioni (etichette, punti, scie) ----------

function puntiA(over, anc) {
  // [ancora, numero, spostamento del bollino rispetto al punto]
  const voci = [[anc.fermo, '1', [24, -20]], [anc.perno, '2', [28, 8]], [anc.sbarra, '3', [-2, -24]]];
  for (const [[x, y], n, [dx, dy]] of voci) {
    const bx = x + dx, by = y + dy;
    const L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    el('path', { d: `M${f1(x + ux * 3)} ${f1(y + uy * 3)}L${f1(bx - ux * 9)} ${f1(by - uy * 9)}`, class: 'a-filo' }, over);
    el('circle', { cx: f1(x), cy: f1(y), r: 2.6, class: 'a-punto' }, over);
    el('circle', { cx: f1(bx), cy: f1(by), r: 11, class: 'a-alone' }, over);
    el('circle', { cx: f1(bx), cy: f1(by), r: 7.5, class: 'a-punto' }, over);
    testo(over, f1(bx), f1(by + 3.4), n, { class: 'a-num', 'text-anchor': 'middle' });
  }
}

function etichetteB(over, anc) {
  // [ancora, numero, nome, lato, y dell'etichetta]
  const voci = [
    [anc.carrucola, '1', 'Carrucola', 'd', 30],
    [anc.cavo, '2', 'Cavo', 'd', 88],
    [anc.sbarra, '3', 'Sbarra', 's', 112],
    [anc.perno, '4', 'Perno', 's', 278],
    [anc.pacco, '5', 'Pacco pesi', 's', 330],
    [anc.fermo, '6', 'Fermo cosce', 'd', 236],
    [anc.sedile, '7', 'Sedile', 's', 214],
  ];
  for (const [[ax, ay], n, nome, lato, y] of voci) {
    const x = lato === 's' ? 16 : 344;
    const xl = lato === 's' ? x + 9 : x - 9;
    el('path', { d: `M${xl} ${y}H${f1(xl + (lato === 's' ? 14 : -14))}L${f1(ax)} ${f1(ay)}`, class: 'b-guida' }, over);
    el('circle', { cx: f1(ax), cy: f1(ay), r: 1.8, class: 'b-capo' }, over);
    el('circle', { cx: x, cy: y, r: 8, class: 'b-tondo' }, over);
    testo(over, x, y + 3.3, n, { class: 'b-num', 'text-anchor': 'middle' });
    testo(over, lato === 's' ? x - 8 : x + 8, y + 19, nome, { class: 'b-nome', 'text-anchor': lato === 's' ? 'start' : 'end' });
  }
}

function etichetteMuscoliB(over) {
  const voci = [['dorsali', 'Dorsali', 's', 250], ['bicipiteL', 'Bicipiti', 'd', 150]];
  return voci.map(([chiave, nome, lato, y]) => {
    const x = lato === 's' ? 8 : 352;
    const g = el('g', {}, over);
    const guida = el('path', { class: 'b-guida b-guida-m' }, g);
    const capo = el('circle', { r: 2, class: 'b-capo-m' }, g);
    testo(g, x, y - 5, nome, { class: 'b-nome-m', 'text-anchor': lato === 's' ? 'start' : 'end' });
    return (anc) => {
      const [ax, ay] = anc[chiave];
      const x2 = lato === 's' ? x + 34 : x - 34;
      guida.setAttribute('d', `M${x} ${y}H${x2}L${f1(ax)} ${f1(ay)}`);
      capo.setAttribute('cx', f1(ax)); capo.setAttribute('cy', f1(ay));
    };
  });
}

function scia(over, cam, conFreccia) {
  const { sb, gom } = percorsi(cam);
  el('path', { d: spezzata(sb), class: 'c-scia' }, over);
  el('path', { d: spezzata(gom), class: 'c-scia c-scia-gomito' }, over);
  const fine = sb[sb.length - 1];
  el('circle', { cx: f1(fine[0]), cy: f1(fine[1]), r: 9, class: 'c-arrivo' }, over);
  if (conFreccia) {
    const a = sb[sb.length - 4], b = sb[sb.length - 2];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const pt = (r, d) => [b[0] + Math.cos(ang + d) * r, b[1] + Math.sin(ang + d) * r];
    el('path', { d: spezzata([pt(7, 2.6), b, pt(7, -2.6)]), class: 'c-freccia' }, over);
  }
  return { sb, fine };
}

// ---------- Montaggio ----------

const animate = [];
let contatore = 0;

function monta(sezione) {
  const tema = sezione.dataset.tema;
  const coppia = sezione.querySelector('.coppia');
  for (const tipo of ['prepara', 'serie']) {
    const nodo = document.getElementById(`t-${tipo}`).content.firstElementChild.cloneNode(true);
    nodo.classList.add(`tema-${tema}`);
    coppia.appendChild(nodo);
    const svg = nodo.querySelector('.s-svg');
    const id = `s${contatore++}`;
    const cam = nuovaCamera(svg, tema, tipo);
    if (tema === 'a') {
      const defs = el('defs', {}, svg);
      defs.innerHTML = defsA(id);
    }
    const sotto = el('g', { class: 'sotto' }, svg);
    const strato = el('g', { class: 'disegno' }, svg);
    const over = el('g', { class: 'sopra' }, svg);

    if (tipo === 'prepara') {
      const sc = scena(0, cam);
      if (tema === 'c') {
        const fine = scena(1, cam);
        strato.innerHTML = disegnaC(sc.prims, { id, contorni: [{ prims: fine.prims, opacita: 0.9 }], muscoli: false });
        const { fine: pf } = scia(over, cam, true);
        const xn = 348, yn = f1(pf[1]);
        el('path', { d: `M${f1(pf[0] + 9)} ${yn}H${xn - 64}`, class: 'c-guida' }, over);
        testo(over, xn, yn - 3, 'La sbarra', { class: 'c-nota', 'text-anchor': 'end' });
        testo(over, xn, yn + 11, 'arriva qui', { class: 'c-nota', 'text-anchor': 'end' });
      } else {
        strato.innerHTML = disegna[tema](sc.prims, { id, muscoli: false });
        if (tema === 'a') puntiA(over, sc.ancore);
        if (tema === 'b') etichetteB(over, sc.ancore);
      }
      continue;
    }

    // Serie in corso
    const indicazione = nodo.querySelector('.s-indicazione');
    let aggiornaEtichette = [];
    if (tema === 'b') aggiornaEtichette = etichetteMuscoliB(over);
    if (tema === 'c') scia(sotto, cam, false);
    let ultimaFrase = '';
    const quadro = (sec) => {
      const { t, tirando } = fase(sec);
      const sc = scena(t, cam);
      const intensita = tirando ? 0.55 + 0.45 * t : 0.35 + 0.4 * t;
      if (tema === 'c') {
        const fantasmi = [0.12, 0.24, 0.36].map((dt, i) => ({ prims: scena(fase(sec - dt).t, cam).prims, opacita: [0.3, 0.18, 0.09][i] }));
        strato.innerHTML = disegnaC(sc.prims, { id, fantasmi, intensita });
      } else {
        strato.innerHTML = disegna[tema](sc.prims, { id, intensita });
      }
      for (const f of aggiornaEtichette) f(sc.ancore);
      const frase = tirando ? 'Tira: gomiti verso i fianchi' : 'Torna su piano, in 2 secondi';
      if (frase !== ultimaFrase) { indicazione.textContent = frase; ultimaFrase = frase; }
    };
    const voce = { nodo, quadro, visibile: true };
    animate.push(voce);
    quadro(0.62);
  }
}

document.querySelectorAll('.direzione').forEach(monta);

// ---------- Scala dei telefoni ----------

const ro = new ResizeObserver((voci) => {
  for (const v of voci) {
    const box = v.target;
    const s = Math.min(1, box.clientWidth / 380);
    box.style.setProperty('--s', s.toFixed(4));
  }
});
document.querySelectorAll('.telefono-box').forEach((b) => ro.observe(b));

// ---------- Movimento ----------

const io = new IntersectionObserver((voci) => {
  for (const v of voci) {
    const a = animate.find((x) => x.nodo === v.target);
    if (a) a.visibile = v.isIntersecting;
  }
}, { rootMargin: '120px' });
animate.forEach((a) => io.observe(a.nodo));

const pulsante = document.getElementById('moto');
const t0 = performance.now();
let rafId = 0;
function ciclo(ora) {
  const sec = (ora - t0) / 1000;
  for (const a of animate) if (a.visibile) a.quadro(sec);
  rafId = requestAnimationFrame(ciclo);
}
function applicaMoto() {
  document.documentElement.dataset.moto = inMoto ? 'si' : 'no';
  pulsante.textContent = inMoto ? 'Ferma il movimento' : 'Mostra il movimento';
  pulsante.setAttribute('aria-pressed', String(inMoto));
  cancelAnimationFrame(rafId);
  if (inMoto) rafId = requestAnimationFrame(ciclo);
  else for (const a of animate) a.quadro(0.62);
}
pulsante.addEventListener('click', () => { inMoto = !inMoto; applicaMoto(); });
applicaMoto();

