// Manichino articolato in SVG, mosso con cinematica diretta.
// Ogni posa è un insieme di angoli delle articolazioni; le pose chiave si interpolano
// con curve di Hermite (Catmull-Rom). Gli arti possono uscire dal piano del disegno
// (canale z, in gradi): la loro lunghezza proiettata si accorcia, come in una vista vera.
// Angoli in gradi, nel sistema SVG: 0 = verso destra, 90 = verso il basso, -90 = verso l'alto.

const NS = 'http://www.w3.org/2000/svg';
const RAD = Math.PI / 180;

// Misure del manichino (unità del disegno, figura in piedi alta circa 170).
const M = { busto: 46, baseCollo: 52, collo: 6, testa: 11, braccio: 30, avambraccio: 26, coscia: 44, tibia: 42 };

// Sagome in coordinate locali del busto: [lungo l'asse anca→spalla, verso il davanti].
const TORSO = [[-4, 6.5], [8, 9.5], [22, 9.8], [34, 12.2], [44, 11.5], [51, 6.5], [54, 0], [52, -7], [42, -10.5], [28, -8.5], [14, -8.5], [3, -12], [-6, -6]];
const PETTORALE = [[30, 8.5], [36, 12.2], [44, 11.6], [48.5, 7.5], [42, 5.5], [34, 5.5]];
const DORSALE = [[45, -5], [41, -10.1], [30, -8.5], [17, -8.6], [19, -4.5], [33, -4.2]];
const GLUTEO = [[10, -9], [3, -12.3], [-5.5, -7.2], [-3, -2.5], [5, -4]];

function nodo(tag, attr = {}, padre) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attr)) e.setAttribute(k, String(v));
  if (padre) padre.appendChild(e);
  return e;
}

export function nuovoSvg(classe) {
  return nodo('svg', { class: classe || 'figura-svg', 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid meet' });
}

const r2 = (n) => Math.round(n * 100) / 100;
const dir = (a) => [Math.cos(a * RAD), Math.sin(a * RAD)];
const piu = (p, v, s = 1) => [p[0] + v[0] * s, p[1] + v[1] * s];
const sposta = (p, o) => [p[0] + o[0], p[1] + o[1]];
const limZ = (z) => Math.max(0, Math.min(84, z || 0));
const distanza = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function linea(el, a, b) {
  el.setAttribute('x1', r2(a[0])); el.setAttribute('y1', r2(a[1]));
  el.setAttribute('x2', r2(b[0])); el.setAttribute('y2', r2(b[1]));
}
function centro(el, c) { el.setAttribute('cx', r2(c[0])); el.setAttribute('cy', r2(c[1])); }

function percorsoChiuso(P) {
  const n = P.length;
  let d = `M${r2(P[0][0])} ${r2(P[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r2(c1[0])} ${r2(c1[1])} ${r2(c2[0])} ${r2(c2[1])} ${r2(p2[0])} ${r2(p2[1])}`;
  }
  return d + 'Z';
}

// Interpolazione di Hermite con tangenti alla Catmull-Rom (tempi non uniformi).
// È lineare nei valori delle chiavi: se due canali hanno somma costante in tutte le chiavi
// (per esempio spalla + gomito = avambraccio verticale), la somma resta costante anche in mezzo.
function interpola(chiavi, d) {
  const n = chiavi.length;
  if (d <= chiavi[0].d) return { ...chiavi[0].p };
  if (d >= chiavi[n - 1].d) return { ...chiavi[n - 1].p };
  let i = 0;
  while (d > chiavi[i + 1].d) i++;
  const k0 = chiavi[Math.max(0, i - 1)], k1 = chiavi[i], k2 = chiavi[i + 1], k3 = chiavi[Math.min(n - 1, i + 2)];
  const h = k2.d - k1.d, s = (d - k1.d) / h, s2 = s * s, s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
  const out = {};
  for (const c of Object.keys(k1.p)) {
    const p1 = k1.p[c], p2 = k2.p[c];
    const m1 = k0 === k1 ? p2 - p1 : ((p2 - k0.p[c]) / (k2.d - k0.d)) * h;
    const m2 = k3 === k2 ? p2 - p1 : ((k3.p[c] - p1) / (k3.d - k1.d)) * h;
    out[c] = h00 * p1 + h10 * m1 + h01 * p2 + h11 * m2;
  }
  return out;
}

// Dalla posa (angoli) alle posizioni delle articolazioni.
// radice 'caviglia': il piede è fermo a terra e la catena sale (squat).
// radice 'anca': il bacino è fermo (panca, sedile) e la catena scende verso i piedi.
// Definizioni comuni: ginocchio = coscia(ginocchio→anca) − tibia(caviglia→ginocchio);
// anca = busto − coscia(ginocchio→anca); spalla = braccio − busto; gomito = avambraccio − braccio.
function risolvi(p, radice) {
  const J = {};
  if (radice === 'caviglia') {
    J.caviglia = [p.x, p.y];
    J.ginocchio = piu(J.caviglia, dir(p.tibia), M.tibia);
    const coscia = p.tibia + p.ginocchio;
    J.anca = piu(J.ginocchio, dir(coscia), M.coscia);
    J.aBusto = coscia + p.anca;
  } else {
    J.anca = [p.x, p.y];
    J.aBusto = p.busto;
    const cosciaGiu = p.busto - p.anca + 180;
    J.ginocchio = piu(J.anca, dir(cosciaGiu), M.coscia);
    J.caviglia = piu(J.ginocchio, dir(cosciaGiu - p.ginocchio), M.tibia);
  }
  const u = dir(J.aBusto);
  J.u = u;
  J.n = [-u[1], u[0]]; // il davanti del busto (figura rivolta a destra rispetto al proprio asse)
  J.spalla = piu(J.anca, u, M.busto);
  J.baseCollo = piu(J.anca, u, M.baseCollo);
  J.testa = piu(J.baseCollo, dir(J.aBusto + p.collo), M.collo + M.testa);
  const aBraccio = J.aBusto + p.spalla;
  J.gomito = piu(J.spalla, dir(aBraccio), M.braccio * Math.cos(limZ(p.zB) * RAD));
  J.mano = piu(J.gomito, dir(aBraccio + p.gomito), M.avambraccio * Math.cos(limZ(p.zA) * RAD));
  const vp = dir(p.piede);
  const base = piu(J.caviglia, [-vp[1], vp[0]], 4);
  J.tallone = piu(base, vp, -6);
  J.punta = piu(base, vp, 19);
  return J;
}

const loc = (J, a, b) => [J.anca[0] + J.u[0] * a + J.n[0] * b, J.anca[1] + J.u[1] * a + J.n[1] * b];

// Davanti di un segmento che va verso l'estremità (coscia anca→ginocchio, braccio spalla→gomito).
function lato(a, b, verso) {
  const L = distanza(a, b) || 1;
  const v = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  return verso === 'davanti' ? [v[1], -v[0]] : [-v[1], v[0]];
}
function fascia(el, a, b, verso, scarto, da = 0.16, fino = 0.8) {
  const n = lato(a, b, verso);
  const p = (t) => [a[0] + (b[0] - a[0]) * t + n[0] * scarto, a[1] + (b[1] - a[1]) * t + n[1] * scarto];
  linea(el, p(da), p(fino));
}

// ---------- Scene ----------

const SCENE = {
  // Vista di lato: si vedono anca che va indietro, ginocchia vicino alle punte, schiena dritta.
  squat: {
    radice: 'caviglia',
    viewBox: [0, 0, 240, 200],
    lontano: { gambe: [-6, 0], braccia: [-4, -2] },
    base: { x: 108, y: 182.5, piede: 0, zB: 0, zA: 0 },
    chiavi: [
      { d: 0, p: { tibia: -88, ginocchio: -4, anca: 2, spalla: 165, gomito: -6, collo: 0 } },
      { d: 0.45, p: { tibia: -76, ginocchio: -52, anca: 66, spalla: 97, gomito: -5, collo: -6 } },
      { d: 1, p: { tibia: -61, ginocchio: -105, anca: 118, spalla: 43, gomito: -2, collo: -12 } },
    ],
    muscoli: { gambe: ['quadricipiti'], busto: ['glutei'], braccia: [] },
    costruisci(S, J0) {
      const pav = J0.caviglia[1] + 7.5;
      nodo('line', { x1: 14, y1: pav + 2.5, x2: 226, y2: pav + 2.5, class: 'pavimento' }, S.dietro);
      nodo('rect', { x: 54, y: pav - 1, width: 128, height: 5, rx: 2.5, class: 'tappetino' }, S.dietro);
      const xp = J0.punta[0] + 3.5;
      nodo('line', { x1: xp, y1: pav - 7, x2: xp, y2: pav - 116, class: 'guida' }, S.dietro);
      return null;
    },
  },

  // Vista di lato, testa a sinistra: avambracci verticali, manubri dal petto a sopra le spalle.
  // Il braccio esce dal piano verso chi guarda (gomiti aperti a circa 45-60 gradi dal busto).
  panca: {
    radice: 'anca',
    viewBox: [68, 49, 192, 160],
    lontano: { gambe: [-6, 0], braccia: [-4, -3] },
    base: { x: 176, y: 138, busto: 180, anca: -15, ginocchio: -80, piede: 0, collo: 0, zA: 0 },
    chiavi: [
      { d: 0, p: { spalla: -265, gomito: -5, zB: 4 } },
      { d: 0.5, p: { spalla: -234, gomito: -36, zB: 72 } },
      { d: 1, p: { spalla: -110, gomito: -160, zB: 55 } },
    ],
    muscoli: { gambe: [], busto: ['pettorali'], braccia: ['tricipiti', 'deltoidi'] },
    costruisci(S, J0) {
      const yb = J0.anca[1] + 10, pav = J0.caviglia[1] + 7.5, xa = J0.anca[0];
      const x1 = xa - 84, x2 = xa + 24;
      nodo('line', { x1: 60, y1: pav + 2.5, x2: 268, y2: pav + 2.5, class: 'pavimento' }, S.dietro);
      const t = { class: 'telaio', 'stroke-width': 5 };
      nodo('line', { ...t, x1: x1 + 12, y1: yb + 12, x2: x2 - 8, y2: yb + 12 }, S.dietro);
      nodo('line', { ...t, x1: x1 + 20, y1: yb + 12, x2: x1 + 20, y2: pav - 1 }, S.dietro);
      nodo('line', { ...t, x1: x2 - 16, y1: yb + 12, x2: x2 - 16, y2: pav - 1 }, S.dietro);
      nodo('line', { ...t, x1: x1 + 7, y1: pav - 1, x2: x1 + 33, y2: pav - 1 }, S.dietro);
      nodo('line', { ...t, x1: x2 - 29, y1: pav - 1, x2: x2 - 3, y2: pav - 1 }, S.dietro);
      nodo('rect', { x: x1, y: yb, width: x2 - x1, height: 9, rx: 4.5, class: 'imbottitura' }, S.dietro);
      const manubrio = (padre) => {
        const g = nodo('g', {}, padre);
        nodo('circle', { r: 10, class: 'peso' }, g);
        nodo('circle', { r: 6.5, class: 'peso-anello' }, g);
        nodo('circle', { r: 2.4, class: 'mozzo' }, g);
        return g;
      };
      return { lontano: manubrio(S.lontano), vicino: manubrio(S.davanti) };
    },
    aggiorna(st, J, oB) {
      const m = J.mano, ml = sposta(J.mano, oB);
      st.vicino.setAttribute('transform', `translate(${r2(m[0])} ${r2(m[1])})`);
      st.lontano.setAttribute('transform', `translate(${r2(ml[0])} ${r2(ml[1])})`);
    },
  },

  // Vista di lato, seduti di fronte al pacco pesi: si vedono busto appena inclinato,
  // sbarra che scende al petto alto, cavo e pacco pesi che salgono insieme.
  lat: {
    radice: 'anca',
    viewBox: [36, 90, 244, 203],
    lontano: { gambe: [-6, 0], braccia: [-3, -2] },
    base: { x: 112, y: 236, ginocchio: -95, piede: 0 },
    chiavi: [
      { d: 0, p: { busto: -98, anca: 79, spalla: 18, gomito: -5, zB: 25, zA: 15, collo: 2 } },
      { d: 0.5, p: { busto: -102, anca: 75, spalla: 112, gomito: -96, zB: 70, zA: 8, collo: 6 } },
      { d: 1, p: { busto: -106, anca: 71, spalla: 186, gomito: -138, zB: 40, zA: 22, collo: 10 } },
    ],
    muscoli: { gambe: [], busto: ['dorsali'], braccia: ['bicipiti'] },
    costruisci(S, J0, oB) {
      const pav = J0.caviglia[1] + 7.5, xa = J0.anca[0], ya = J0.anca[1];
      const c1 = xa + 84, c2 = xa + 110, cm = (c1 + c2) / 2;
      const yTop = ya - 141, yPul = yTop + 12;
      const barra0 = sposta(J0.mano, [oB[0] * 0.5, oB[1] * 0.5]);
      const xp = barra0[0] + 1.5;
      const t = (w) => ({ class: 'telaio', 'stroke-width': w });
      nodo('line', { x1: 34, y1: pav + 2.5, x2: 276, y2: pav + 2.5, class: 'pavimento' }, S.dietro);
      nodo('line', { ...t(6), x1: xa - 30, y1: pav - 1, x2: c2 + 8, y2: pav - 1 }, S.dietro);
      nodo('line', { ...t(1.6), x1: c1 + 6, y1: yTop + 22, x2: c1 + 6, y2: pav - 3 }, S.dietro);
      nodo('line', { ...t(1.6), x1: c2 - 6, y1: yTop + 22, x2: c2 - 6, y2: pav - 3 }, S.dietro);
      const piastre = [];
      const nP = 10, scelte = 5, passo = 8.5;
      for (let k = 0; k < nP; k++) {
        const y = pav - 4 - (k + 1) * passo;
        piastre.push({ el: nodo('rect', { x: c1 + 3, y, width: c2 - c1 - 6, height: 7, rx: 1.5, class: 'piastra' }, S.dietro), y, mobile: k >= nP - scelte });
      }
      const perno = nodo('circle', { r: 2, class: 'perno' }, S.dietro);
      const yPerno = piastre[nP - scelte].y + 3.5;
      nodo('line', { ...t(5), x1: c1, y1: yTop, x2: c1, y2: pav - 1 }, S.dietro);
      nodo('line', { ...t(5), x1: c2, y1: yTop, x2: c2, y2: pav - 1 }, S.dietro);
      nodo('line', { ...t(3), x1: xp, y1: yTop, x2: xp, y2: yPul }, S.dietro);
      nodo('line', { ...t(7), x1: xp - 8, y1: yTop, x2: c2 + 4, y2: yTop }, S.dietro);
      // seduta e rullo sopra le cosce
      nodo('line', { ...t(6), x1: xa - 2, y1: ya + 16, x2: xa - 2, y2: pav - 1 }, S.dietro);
      nodo('rect', { x: xa - 26, y: ya + 8, width: 48, height: 9, rx: 4.5, class: 'imbottitura' }, S.dietro);
      nodo('line', { ...t(4), x1: xa + 48, y1: ya - 11, x2: c1, y2: ya - 11 }, S.dietro);
      nodo('rect', { x: xa + 28, y: ya - 16.5, width: 22, height: 11, rx: 5.5, class: 'imbottitura' }, S.davantiGambe);
      // cavo, pulegge e sbarra
      const cavo = nodo('polyline', { class: 'cavo' }, S.mezzo);
      const pulA = [cm, yPul], pulB = [xp, yPul];
      for (const c of [pulA, pulB]) {
        nodo('circle', { cx: c[0], cy: c[1], r: 6.5, class: 'puleggia' }, S.mezzo);
        nodo('circle', { cx: c[0], cy: c[1], r: 1.8, class: 'mozzo-scuro' }, S.mezzo);
      }
      const sbarra = nodo('line', { class: 'sbarra' }, S.mezzo);
      return { piastre, perno, yPerno, cavo, sbarra, pulA, pulB, cm, c2, l0: distanza(pulB, barra0) };
    },
    aggiorna(st, J, oB) {
      const barra = sposta(J.mano, [oB[0] * 0.5, oB[1] * 0.5]);
      const salita = Math.max(0, distanza(st.pulB, barra) - st.l0);
      for (const p of st.piastre) if (p.mobile) p.el.setAttribute('y', r2(p.y - salita));
      centro(st.perno, [st.c2 - 6, st.yPerno - salita]);
      const cimaPacco = st.piastre[st.piastre.length - 1].y - salita;
      st.cavo.setAttribute('points', [[st.cm, cimaPacco], st.pulA, st.pulB, barra].map((q) => `${r2(q[0])},${r2(q[1])}`).join(' '));
      linea(st.sbarra, sposta(J.mano, [-oB[0] * 1.6, -oB[1] * 1.6]), sposta(J.mano, [oB[0] * 2.6, oB[1] * 2.6]));
    },
  },
};

export const ID_SCENE = Object.keys(SCENE);

// Crea il manichino e gli attrezzi dentro un <svg>. Restituisce { aggiorna(d, sforzo) }:
// d va da 0 (inizio del movimento) a 1 (punto di massima escursione).
export function creaFigura(svg, id) {
  const sc = SCENE[id];
  if (!sc) throw new Error('Esercizio sconosciuto: ' + id);
  svg.setAttribute('viewBox', sc.viewBox.join(' '));
  while (svg.firstChild) svg.firstChild.remove();
  const radice = nodo('g', { class: 'figura' }, svg);
  const S = {};
  for (const nome of ['dietro', 'lontano', 'busto', 'mezzo', 'gambaVicina', 'davantiGambe', 'braccioVicino', 'davanti']) {
    S[nome] = nodo('g', { class: 'strato-' + nome }, radice);
  }
  const arto = (padre, w, alone) => ({
    a: alone ? nodo('line', { class: 'alone', 'stroke-width': w + 5 }, padre) : null,
    l: nodo('line', { class: 'arto', 'stroke-width': w }, padre),
  });
  const E = {
    lCoscia: arto(S.lontano, 15), lTibia: arto(S.lontano, 11), lPiede: arto(S.lontano, 7),
    lBraccio: arto(S.lontano, 11), lAvamb: arto(S.lontano, 9), lMano: nodo('circle', { r: 5, class: 'corpo' }, S.lontano),
    collo: nodo('line', { class: 'arto', 'stroke-width': 9 }, S.busto),
    torso: nodo('path', { class: 'corpo' }, S.busto),
    testa: nodo('circle', { r: M.testa, class: 'corpo' }, S.busto),
  };
  const mBusto = {};
  if (sc.muscoli.busto.includes('glutei')) mBusto.glutei = nodo('path', { class: 'muscolo' }, S.busto);
  if (sc.muscoli.busto.includes('pettorali')) mBusto.pettorali = nodo('path', { class: 'muscolo' }, S.busto);
  if (sc.muscoli.busto.includes('dorsali')) mBusto.dorsali = nodo('path', { class: 'muscolo' }, S.busto);
  Object.assign(E, { coscia: arto(S.gambaVicina, 15, true), tibia: arto(S.gambaVicina, 11, true), piede: arto(S.gambaVicina, 7, true) });
  const mQuad = sc.muscoli.gambe.includes('quadricipiti') ? nodo('line', { class: 'muscolo', 'stroke-width': 7.5 }, S.gambaVicina) : null;
  Object.assign(E, { braccio: arto(S.braccioVicino, 11, true) });
  const mBraccio = sc.muscoli.braccia.find((m) => m === 'tricipiti' || m === 'bicipiti');
  const mBr = mBraccio ? nodo('line', { class: 'muscolo', 'stroke-width': 5.5 }, S.braccioVicino) : null;
  const mDelt = sc.muscoli.braccia.includes('deltoidi') ? nodo('circle', { r: 5.6, class: 'muscolo' }, S.braccioVicino) : null;
  Object.assign(E, { avamb: arto(S.braccioVicino, 9, true), mano: nodo('circle', { r: 5, class: 'corpo' }, S.braccioVicino) });

  const base = sc.chiavi.map((k) => ({ d: k.d, p: { ...sc.base, ...k.p } }));
  const J0 = risolvi(interpola(base, 0), sc.radice);
  const stato = sc.costruisci(S, J0, sc.lontano.braccia);

  const metti = (e, a, b) => { if (e.a) linea(e.a, a, b); linea(e.l, a, b); };

  function aggiorna(d, sforzo = 0.8) {
    const J = risolvi(interpola(base, Math.max(0, Math.min(1, d))), sc.radice);
    const oG = sc.lontano.gambe, oB = sc.lontano.braccia;
    metti(E.lCoscia, sposta(J.anca, oG), sposta(J.ginocchio, oG));
    metti(E.lTibia, sposta(J.ginocchio, oG), sposta(J.caviglia, oG));
    metti(E.lPiede, sposta(J.tallone, oG), sposta(J.punta, oG));
    metti(E.lBraccio, sposta(J.spalla, oB), sposta(J.gomito, oB));
    metti(E.lAvamb, sposta(J.gomito, oB), sposta(J.mano, oB));
    centro(E.lMano, sposta(J.mano, oB));
    linea(E.collo, J.baseCollo, J.testa);
    E.torso.setAttribute('d', percorsoChiuso(TORSO.map(([a, b]) => loc(J, a, b))));
    centro(E.testa, J.testa);
    if (mBusto.glutei) mBusto.glutei.setAttribute('d', percorsoChiuso(GLUTEO.map(([a, b]) => loc(J, a, b))));
    if (mBusto.pettorali) mBusto.pettorali.setAttribute('d', percorsoChiuso(PETTORALE.map(([a, b]) => loc(J, a, b))));
    if (mBusto.dorsali) mBusto.dorsali.setAttribute('d', percorsoChiuso(DORSALE.map(([a, b]) => loc(J, a, b))));
    metti(E.coscia, J.anca, J.ginocchio);
    metti(E.tibia, J.ginocchio, J.caviglia);
    metti(E.piede, J.tallone, J.punta);
    if (mQuad) fascia(mQuad, J.anca, J.ginocchio, 'davanti', 2.6, 0.18, 0.78);
    metti(E.braccio, J.spalla, J.gomito);
    if (mBr) {
      if (distanza(J.spalla, J.gomito) < 9) mBr.setAttribute('visibility', 'hidden');
      else { mBr.removeAttribute('visibility'); fascia(mBr, J.spalla, J.gomito, mBraccio === 'bicipiti' ? 'davanti' : 'dietro', 2.2, 0.22, 0.82); }
    }
    if (mDelt) centro(mDelt, piu(J.spalla, J.n, 2.5));
    metti(E.avamb, J.gomito, J.mano);
    centro(E.mano, J.mano);
    if (sc.aggiorna) sc.aggiorna(stato, J, oB);
    svg.style.setProperty('--sforzo', String(Math.round(Math.max(0, Math.min(1, sforzo)) * 100) / 100));
  }

  aggiorna(0, 0.8);
  return { aggiorna, id };
}
