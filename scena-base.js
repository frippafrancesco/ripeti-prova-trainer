// Base comune delle scene 3D in grafica A: vettori, camera, costruttore delle primitive e manichino.
// Ogni esercizio (stili-scena.js = lat machine, scena-squat.js, scena-panca.js) costruisce la sua
// scena con questi pezzi, così corpo, luce e resa sono gli stessi in tutti e tre.
// Misure in centimetri. x = di lato, y = in alto, z = verso il davanti (della persona o della scena).
// Il corpo è fatto di sfere unite con l'inviluppo convesso dei loro cerchi proiettati.

export const RAD = Math.PI / 180;
export const add = (...v) => v.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const nrm = (a) => mul(a, 1 / (len(a) || 1));
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const media = (...p) => mul(add(...p), 1 / p.length);
export const UP = [0, 1, 0];
export const X = [1, 0, 0];

// Luce principale: in alto a sinistra di chi guarda, un po' davanti (direzione verso la luce),
// riferita alla camera di base (yaw 38): se la camera gira, la luce gira con lei.
const LUCE = nrm([-0.6, 0.9, 0.45]);
const YAW_BASE = 38;
const rotY = (v, gradi) => {
  const c = Math.cos(gradi * RAD), s = Math.sin(gradi * RAD);
  return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
};

// ---------- Camera ----------

export function camera({ yaw = YAW_BASE, pitch = 15, distanza = 620 } = {}) {
  const cY = Math.cos(yaw * RAD), sY = Math.sin(yaw * RAD);
  const cP = Math.cos(pitch * RAD), sP = Math.sin(pitch * RAD);
  const cam = { k: 1, cx: 0, cy: 0, w: [-sY * cP, sP, cY * cP] };
  cam.luce = yaw === YAW_BASE ? LUCE : rotY(LUCE, YAW_BASE - yaw);
  cam.proj = (p) => {
    const x1 = p[0] * cY + p[2] * sY;
    const z1 = -p[0] * sY + p[2] * cY;
    const y2 = p[1] * cP - z1 * sP;
    const d = p[1] * sP + z1 * cP;
    const s = (distanza / (distanza - d)) * cam.k;
    return { x: cam.cx + x1 * s, y: cam.cy - y2 * s, s, d };
  };
  cam.prof = (p) => dot(p, cam.w);
  // Inquadra i punti nel riquadro W×H con i margini [alto, destra, basso, sinistra].
  cam.adatta = (punti, W, H, m = [10, 10, 10, 10]) => {
    cam.k = 1; cam.cx = 0; cam.cy = 0;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of punti) {
      const q = cam.proj(p);
      x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y);
    }
    return cam.riquadra([x0, y0, x1, y1], W, H, m);
  };
  // Inquadra le primitive già proiettate (a k = 1): tiene conto anche dello spessore di corpo e attrezzi.
  // scenaAl(t) restituisce le primitive al tempo t; filtro sceglie quali contano.
  cam.adattaScena = (scenaAl, tempi, W, H, m = [10, 10, 10, 10], filtro = () => true) => {
    cam.k = 1; cam.cx = 0; cam.cy = 0;
    const b = [Infinity, Infinity, -Infinity, -Infinity];
    const tieni = (pts) => { for (const [x, y] of pts) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } };
    for (const t of tempi) {
      for (const p of scenaAl(t)) {
        if (!filtro(p)) continue;
        if (p.pts) tieni(p.pts);
        if (p.facce) for (const f of p.facce) tieni(f.pts);
      }
    }
    return cam.riquadra(b, W, H, m);
  };
  cam.riquadra = ([x0, y0, x1, y1], W, H, m) => {
    const lw = W - m[1] - m[3], lh = H - m[0] - m[2];
    const k = Math.min(lw / (x1 - x0), lh / (y1 - y0));
    cam.k = k;
    cam.cx = m[3] + (lw - (x1 - x0) * k) / 2 - x0 * k;
    cam.cy = m[0] + (lh - (y1 - y0) * k) / 2 - y0 * k;
    return cam;
  };
  return cam;
}

// ---------- Geometria 2D ----------

export function inviluppo(P) {
  P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) {
    while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop();
    lo.push(p);
  }
  for (let i = P.length - 1; i >= 0; i--) {
    const p = P[i];
    while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop();
    up.push(p);
  }
  up.pop(); lo.pop();
  return lo.concat(up);
}

function sagomaCerchi(cs, n = 20) {
  const pts = [];
  for (const c of cs) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push([c.x + c.r * Math.cos(a), c.y + c.r * Math.sin(a)]);
    }
  }
  return inviluppo(pts);
}

// ---------- Cinematica ----------

export function easeSin(x) { return 0.5 - 0.5 * Math.cos(Math.PI * x); }

// Due segmenti L1, L2 da S verso T; il giunto in mezzo si piega dalla parte di polo.
export function ik(S, T, L1, L2, polo) {
  let d = len(sub(T, S));
  const dir = nrm(sub(T, S));
  d = Math.min(d, L1 + L2 - 0.05);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pp = nrm(sub(polo, mul(dir, dot(polo, dir))));
  return add(S, mul(dir, a), mul(pp, h));
}

// Assi del busto inclinato in avanti (gradi > 0) o indietro (gradi < 0) su x:
// u = lungo la schiena verso la testa, f = verso il petto.
export function assi(gradi) {
  const L = gradi * RAD;
  return { u: [0, Math.cos(L), -Math.sin(L)], f: [0, Math.sin(L), Math.cos(L)] };
}

// Lunghezze del manichino (cm): uguali in tutte le scene.
export const MISURE = { coscia: 41, gamba: 43.8, omero: 30, avambraccio: 34, polso: 27, caviglia: 9 };

// ---------- Costruttore delle primitive ----------
// Ogni primitiva appartiene a un gruppo con una profondità: i gruppi si disegnano dal più lontano.

export function costruttore(cam) {
  const lista = [];
  const prof = new Map();
  let n = 0;
  const G = (nome, d) => {
    if (!prof.has(nome)) prof.set(nome, d);
    return (prim) => { prim.gruppo = nome; prim.n = n++; lista.push(prim); return prim; };
  };
  const P = (p) => { const q = cam.proj(p); return [q.x, q.y]; };
  const C = (p, r) => { const q = cam.proj(p); return { x: q.x, y: q.y, r: r * q.s }; };

  const corpo = (put, parte, sfere, extra = {}) => {
    const cs = sfere.map(([p, r]) => C(p, r));
    const prim = { tipo: 'corpo', parte, cerchi: cs, pts: sagomaCerchi(cs), ...extra };
    if (sfere.length >= 2 && extra.asse !== false) {
      const a = cs[0], b = cs[cs.length - 1];
      prim.asse = { a: [a.x, a.y], b: [b.x, b.y], R: Math.max(...cs.map((c) => c.r)) };
    } else delete prim.asse;
    return put(prim);
  };
  const muscolo = (put, punti3, extra = {}) => put({ tipo: 'muscolo', parte: 'muscolo', pts: punti3.map(P), ...extra });

  const anello = (Cn, asse, r, nn = 18) => {
    const ax = nrm(asse);
    const e1 = nrm(cross(ax, Math.abs(ax[1]) < 0.9 ? UP : X));
    const e2 = cross(ax, e1);
    const out = [];
    for (let i = 0; i < nn; i++) {
      const a = (i / nn) * Math.PI * 2;
      out.push(P(add(Cn, mul(e1, r * Math.cos(a)), mul(e2, r * Math.sin(a)))));
    }
    return out;
  };
  const cil = (put, parte, A, B, r, extra = {}) => {
    const ax = sub(B, A);
    const ra = anello(A, ax, r), rb = anello(B, ax, r);
    const verso = dot(ax, cam.w);
    const qa = cam.proj(A), qb = cam.proj(B);
    return put({
      tipo: 'cil', parte, pts: inviluppo([...ra, ...rb]), tappo: verso > 0 ? rb : ra,
      a: [qa.x, qa.y], b: [qb.x, qb.y], R: r * (qa.s + qb.s) / 2, ...extra,
    });
  };
  const linea = (put, parte, punti3, r, extra = {}) => {
    const q = cam.proj(punti3[0]);
    return put({ tipo: 'linea', parte, pts: punti3.map(P), w: 2 * r * q.s, ...extra });
  };
  const scatola = (put, parte, Cn, h, ax = [X, UP, [0, 0, 1]], extra = {}) => {
    const V = [];
    for (let i = 0; i < 8; i++) {
      const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, sz = i & 4 ? 1 : -1;
      V.push(add(Cn, mul(ax[0], h[0] * sx), mul(ax[1], h[1] * sy), mul(ax[2], h[2] * sz)));
    }
    const F = [
      [ax[0], [1, 3, 7, 5]], [mul(ax[0], -1), [0, 4, 6, 2]],
      [ax[1], [2, 6, 7, 3]], [mul(ax[1], -1), [0, 1, 5, 4]],
      [ax[2], [4, 5, 7, 6]], [mul(ax[2], -1), [0, 2, 3, 1]],
    ];
    const facce = [];
    for (const [nv, idx] of F) {
      if (dot(nv, cam.w) <= 0.001) continue;
      facce.push({ pts: idx.map((i) => P(V[i])), luce: Math.max(0, dot(nv, cam.luce)), su: nv[1] > 0.7 });
    }
    return put({ tipo: 'box', parte, facce, ...extra });
  };
  const disco = (put, parte, Cn, asse, r, extra = {}) => {
    const c = C(Cn, r * 0.28);
    return put({ tipo: 'disco', parte, pts: anello(Cn, asse, r, 22), mozzo: c, ...extra });
  };
  // Ombra morbida a terra: ellisse di raggi rx (su x) e rz (su z) all'altezza y di cen.
  const ombra = (put, cen, rx, rz, extra = {}, nn = 32) => {
    const giro = [];
    for (let i = 0; i < nn; i++) {
      const a = (i / nn) * Math.PI * 2;
      giro.push(P(add(cen, [Math.cos(a) * rx, 0, Math.sin(a) * rz])));
    }
    return put({ tipo: 'ombra', parte: 'ombra', pts: giro, c: P(cen), ...extra });
  };
  const ordina = () => lista.sort((a, b) => prof.get(a.gruppo) - prof.get(b.gruppo) || a.n - b.n);

  return { cam, lista, G, P, C, corpo, muscolo, cil, linea, scatola, disco, ombra, ordina };
}

// ---------- Manichino ----------
// ps = posa: T(s, du, df) punto nel riferimento del busto (s di lato, du lungo la schiena, df verso il petto),
// u, f assi del busto, lat = asse di lato (s = +1 / -1), collo, testa, tu, tf (assi della testa),
// lato[s] = { S spalla, E gomito, W polso, G presa, Hj anca, K ginocchio, A caviglia, pf direzione del piede,
//             mano: { asse, avvolgi } }.
// opz.prof: regole di profondità dei gruppi; opz.coscia / busto / braccio / spalla: muscoli in ambra.
// Restituisce il lato vicino a chi guarda (s0) e la profondità del busto.

const piano = (p, y) => [p[0], y, p[2]];

export function manichino(k, ps, opz = {}) {
  const { cam } = k;
  const L = ps.lato;
  const lat = ps.lat || X;
  const s0 = dot(lat, cam.w) > 0 ? 1 : -1; // lato vicino a chi guarda
  const s1 = -s0;
  const regole = opz.prof || {};

  // Gambe: coscia, pantaloncino, gamba con il polpaccio dietro, scarpa appoggiata a terra.
  for (const s of [s1, s0]) {
    const l = L[s];
    const { Hj, K, A } = l;
    const pf = l.pf || [0, 0, 1];
    let d = cam.prof(media(Hj, K, A));
    if (regole.gamba) d = regole.gamba(s === s0, d);
    const g = k.G(s === s0 ? 'gambaV' : 'gambaL', d);
    k.corpo(g, 'pelle', [[Hj, 8.8], [mix(Hj, K, 0.45), 7.8], [K, 5.8]]);
    k.corpo(g, 'pantaloncini', [[Hj, 9.1], [mix(Hj, K, 0.38), 8.4]]);
    if (opz.coscia) opz.coscia(k, g, s, l, s === s0);
    k.corpo(g, 'pelle', [[K, 5.6], [add(mix(K, A, 0.3), mul(l.polpaccio || pf, -2.6)), 6.2], [A, 3.5]]);
    const fl = cross(UP, pf);
    k.corpo(g, 'scarpa', [
      [add(A, [0, -1, 0], mul(pf, -0.5)), 4.2],
      [piano(add(A, mul(pf, -4)), 3.6), 3.6],
      [piano(add(A, mul(pf, 12), mul(fl, 1.5 * s)), 3.8), 4.2],
      [piano(add(A, mul(pf, 19), mul(fl, 2 * s)), 3.4), 3.2],
    ], { asse: false });
  }

  // Busto, collo, testa
  const { T } = ps;
  let dBusto = cam.prof(T(0, 30, 0));
  const busto = k.G('busto', regole.busto ? regole.busto(dBusto) : dBusto);
  corpoBusto(k, busto, T);
  if (opz.busto) opz.busto(k, busto, s0);
  const { collo, testa, tu, tf } = ps;
  k.corpo(busto, 'pelle', [[collo, 5.4], [add(collo, mul(tu, 7)), 4.9]]);
  k.corpo(busto, 'capelli', [[add(testa, mul(tu, 1.8), mul(tf, -1.6)), 10.3], [add(testa, mul(tf, -4.2), mul(tu, -3.2)), 8.6]], { asse: false });
  k.corpo(busto, 'pelle', [[add(testa, mul(tu, -0.6), mul(tf, 1.2)), 9.7], [add(testa, mul(tu, -6), mul(tf, 3.6)), 6.6], [add(testa, mul(tf, 10.6), mul(tu, -1.6)), 1.5]], { asse: false, viso: true });
  k.corpo(busto, 'pelle', [[add(testa, mul(lat, s0 * 9.6), mul(tf, -1.2), mul(tu, -1)), 2.2]], { asse: false, orecchio: true, dettaglio: true });

  // Braccia: di norma il lontano dietro il busto e il vicino davanti.
  // Con opz.avambracci l'avambraccio è un gruppo a sé, con la sua profondità.
  for (const s of [s1, s0]) {
    const l = L[s];
    const { S, E, W } = l;
    const vicino = s === s0;
    let d = cam.prof(media(S, E, W));
    d = regole.braccio ? regole.braccio(vicino, d, dBusto, l) : vicino ? Math.max(d, dBusto + 1) : Math.min(d, dBusto - 1);
    const g = k.G(vicino ? 'braccioV' : 'braccioL', d);
    k.corpo(g, 'pelle', [[S, 6.3], [mix(S, E, 0.4), 5.0], [E, 3.9]]);
    let ga = g;
    if (opz.avambracci) {
      let da = cam.prof(media(E, W));
      if (regole.avambraccio) da = regole.avambraccio(vicino, da, dBusto, l);
      ga = k.G(vicino ? 'avambraccioV' : 'avambraccioL', da);
    }
    k.corpo(ga, 'pelle', [[E, 3.9], [mix(E, W, 0.3), 4.3], [W, 2.7]]);
    if (opz.braccio) opz.braccio(k, g, s, l, vicino);
    k.corpo(g, 'maglia', [[add(S, [0, 0.6, 0]), 6.6], [mix(S, E, 0.34), 5.7]]);
    if (opz.spalla) opz.spalla(k, g, s, l, vicino);
  }

  // Mani: il pugno si chiude attorno alla presa G (asse = direzione dell'impugnatura).
  for (const s of [s1, s0]) {
    const l = L[s];
    const { W, G: Gp } = l;
    const vicino = s === s0;
    let d = cam.prof(Gp);
    if (regole.mano) d = regole.mano(vicino, d, l);
    const g = k.G(vicino ? 'manoV' : 'manoL', d);
    const verso = nrm(sub(W, Gp));
    const m = l.mano || {};
    const asse = m.asse || X, avv = m.avvolgi || [0, 0.8, 1.2];
    k.corpo(g, 'pelle', [[W, 2.8], [add(Gp, mul(verso, 3.6)), 3.6], [add(Gp, mul(asse, 2.6), avv), 3.0], [add(Gp, mul(asse, -2.6), avv), 3.0]], { asse: false, mano: true });
  }
  return { s0, s1, dBusto };
}

// Bacino e torace: pantaloncini e maglia nel riferimento del busto.
function corpoBusto(k, g, T) {
  k.corpo(g, 'pantaloncini', [[T(-8, 3.5, -1), 9.6], [T(8, 3.5, -1), 9.6], [T(0, 5, 2.5), 9], [T(-5.5, 16, 1), 11], [T(5.5, 16, 1), 11]], { asse: false });
  k.corpo(g, 'maglia', [[T(-5.5, 15, 1), 11.4], [T(5.5, 15, 1), 11.4], [T(-8, 29, 2), 12.6], [T(8, 29, 2), 12.6], [T(-9.5, 37.5, 3.2), 11.6], [T(9.5, 37.5, 3.2), 11.6], [T(-13, 43.5, -1), 8.6], [T(13, 43.5, -1), 8.6]], { asse: false });
}

// Parte anteriore di un segmento A→B rispetto a un riferimento (componente di rif perpendicolare al segmento).
export function perpendicolare(A, B, rif) {
  const dir = nrm(sub(B, A));
  return nrm(sub(rif, mul(dir, dot(rif, dir))));
}

// Gruppi che formano il corpo: servono ai bollini per non far passare i fili sopra la persona.
export const GRUPPI_CORPO = new Set(['gambaV', 'gambaL', 'busto', 'braccioV', 'braccioL', 'avambraccioV', 'avambraccioL', 'manoV', 'manoL']);
