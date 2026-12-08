// Scena 3D minima della Lat machine con la persona seduta, proiettata in 2D.
// Tutto è costruito con sfere, cilindri e scatole; le sfere si uniscono con l'inviluppo
// convesso dei loro cerchi proiettati, così braccia e gambe hanno spessore variabile.
// Le tre direzioni grafiche usano la stessa scena: cambia solo il modo di disegnarla.
// Misure in centimetri. x = di lato, y = in alto, z = verso il davanti della persona.

const RAD = Math.PI / 180;
const add = (...v) => v.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => mul(a, 1 / (len(a) || 1));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const UP = [0, 1, 0];
const X = [1, 0, 0];

// Luce principale: in alto a sinistra, un po' davanti (direzione verso la luce).
const LUCE = nrm([-0.6, 0.9, 0.45]);

// ---------- Camera ----------

export function camera({ yaw = 38, pitch = 15, distanza = 620 } = {}) {
  const cY = Math.cos(yaw * RAD), sY = Math.sin(yaw * RAD);
  const cP = Math.cos(pitch * RAD), sP = Math.sin(pitch * RAD);
  const cam = { k: 1, cx: 0, cy: 0, w: [-sY * cP, sP, cY * cP] };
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
    const lw = W - m[1] - m[3], lh = H - m[0] - m[2];
    const k = Math.min(lw / (x1 - x0), lh / (y1 - y0));
    cam.k = k;
    cam.cx = m[3] + (lw - (x1 - x0) * k) / 2 - x0 * k;
    cam.cy = m[0] + (lh - (y1 - y0) * k) / 2 - y0 * k;
    return cam;
  };
  return cam;
}

// Punti estremi della scena, per inquadrarla.
export const ESTREMI_SERIE = [
  [-47, 0, -50], [-47, 176, -50], [-60, 150, 5], [60, 150, 5], [16, 0, 68], [-16, 0, 68], [3, 176, 8],
];
export const ESTREMI = [
  [-47, 0, -50], [-47, 236, -50], [-1, 236, -50], [3, 233, 12],
  [-60, 152, 5], [60, 152, 5], [16, 0, 68], [-16, 0, 68], [-20, 0, 40],
];

// ---------- Geometria 2D ----------

function inviluppo(P) {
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

// ---------- Posa ----------

function easeSin(x) { return 0.5 - 0.5 * Math.cos(Math.PI * x); }

// Ciclo di 3 secondi: tirata in 1 s, ritorno controllato in 2 s.
export function fase(sec) {
  const c = ((sec % 3) + 3) % 3;
  if (c < 1) return { t: easeSin(c), tirando: true };
  return { t: 1 - easeSin((c - 1) / 2), tirando: false };
}

const ANCA = [0, 54, -6];
function assi(gradi) {
  const L = gradi * RAD;
  return { u: [0, Math.cos(L), -Math.sin(L)], f: [0, Math.sin(L), Math.cos(L)] };
}
const SBARRA_ALTA = [0, 158, 5];
const SBARRA_BASSA = (() => {
  const { u, f } = assi(16);
  return add(ANCA, mul(u, 36), mul(f, 15.5));
})();
const PRESA = 41;

function ik(S, T, L1, L2, polo) {
  let d = len(sub(T, S));
  const dir = nrm(sub(T, S));
  d = Math.min(d, L1 + L2 - 0.05);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pp = nrm(sub(polo, mul(dir, dot(polo, dir))));
  return add(S, mul(dir, a), mul(pp, h));
}

// t = 0 braccia in alto (partenza), t = 1 sbarra al petto alto.
export function posa(t) {
  const inc = 6 + 10 * t; // busto appena inclinato indietro
  const { u, f } = assi(inc);
  const T = (s, du, df) => add(ANCA, mul(X, s), mul(u, du), mul(f, df));
  const sp = 2.6 - 3.2 * t; // le spalle scendono mentre si tira
  const testaInc = assi(inc * 0.45 - 3);
  const collo = T(0, 48.5 + sp * 0.5, -1);
  const testa = add(collo, mul(testaInc.u, 13.5), mul(testaInc.f, 2.2));
  const sb = add(mix(SBARRA_ALTA, SBARRA_BASSA, t), [0, 0, 4 * Math.sin(Math.PI * t)]);
  const lato = {};
  for (const s of [-1, 1]) {
    const S = T(18 * s, 44 + sp, -2);
    const G = add(sb, mul(X, PRESA * s));
    const polo = [0.32 * s, -1, -0.05];
    const E = ik(S, G, 30, 34, polo);
    const W = mix(E, G, 27 / 34);
    const Hj = add(ANCA, [9.5 * s, -1, 3]);
    const K = [11 * s, 52, 38];
    const A = [12.5 * s, 9, 46];
    lato[s] = { S, E, W, G, Hj, K, A };
  }
  return { t, u, f, T, collo, testa, tu: testaInc.u, tf: testaInc.f, sb, lato };
}

// ---------- Scena ----------

const TORRE = [-24, 0, -50];
const PIASTRE = 14, PASSO = 2.9, SPESS = 2.6, Y0 = 8, PERNO = 9; // il perno sotto la quinta piastra dall'alto
const CORSA = 38;
const CARR_D = [TORRE[0], 223, TORRE[2]];
const CARR_A = [0, 220.5, 7];
const DIR_TRAVE = nrm(sub([CARR_A[0], 0, CARR_A[2]], [CARR_D[0], 0, CARR_D[2]]));
const ASSE_CARR = nrm(cross(UP, DIR_TRAVE));

export function scena(t, cam, opz = {}) {
  const ps = posa(t);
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
      facce.push({ pts: idx.map((i) => P(V[i])), luce: Math.max(0, dot(nv, LUCE)), su: nv[1] > 0.7 });
    }
    return put({ tipo: 'box', parte, facce, ...extra });
  };
  const disco = (put, parte, Cn, asse, r, extra = {}) => {
    const c = C(Cn, r * 0.28);
    return put({ tipo: 'disco', parte, pts: anello(Cn, asse, r, 22), mozzo: c, ...extra });
  };

  // Ombra a terra
  const ombra = G('ombra', -1e6);
  {
    const cen = [-12, 0, -6];
    const giro = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      giro.push(P(add(cen, [Math.cos(a) * 62, 0, Math.sin(a) * 66])));
    }
    ombra({ tipo: 'ombra', parte: 'ombra', pts: giro, c: P(cen) });
  }

  // Torre con il pacco pesi (dietro la persona)
  const torre = G('torre', cam.prof([-24, 60, -50]));
  const sollevo = t * CORSA;
  {
    const tx = TORRE[0], tz = TORRE[2];
    scatola(torre, 'telaio', [tx, 3, tz], [22, 3, 9]);
    cil(torre, 'telaio', [tx + 20, 3, tz], [tx + 20, 234, tz], 2.8);
    for (const dx of [-9, 9]) cil(torre, 'cromo', [tx + dx, 6, tz], [tx + dx, 207, tz], 0.9);
    linea(torre, 'cavo', [[tx, Y0 + PIASTRE * PASSO + 5 + sollevo, tz], [tx, CARR_D[1], tz]], 0.45);
    for (let i = 0; i < PIASTRE; i++) {
      const su = i >= PERNO ? sollevo : 0;
      const y = Y0 + i * PASSO + SPESS / 2 + su;
      scatola(torre, 'piastra', [tx, y, tz], [14, SPESS / 2, 6.5], undefined, { piastra: i, sollevata: i >= PERNO });
    }
    scatola(torre, 'telaio', [tx, Y0 + PIASTRE * PASSO + 2.4 + sollevo, tz], [6, 2.4, 5]);
    const yp = Y0 + PERNO * PASSO + SPESS / 2 + sollevo;
    cil(torre, 'cromo', [tx + 3, yp, tz + 6.5], [tx + 3, yp, tz + 11], 0.7);
    cil(torre, 'perno', [tx + 3, yp, tz + 10.5], [tx + 3, yp, tz + 14], 2.1, { perno: true });
    cil(torre, 'telaio', [tx - 20, 3, tz], [tx - 20, 234, tz], 2.8);
    cil(torre, 'telaio', [tx - 22.5, 234, tz], [tx + 22.5, 234, tz], 2.8);
    cil(torre, 'telaio', [tx - 20, 208, tz], [tx + 20, 208, tz], 1.6);
  }

  // Trave in alto con le due carrucole
  const trave = G('trave', cam.prof([-12, 228, -20]) + 60);
  {
    const fine = add(CARR_A, mul(DIR_TRAVE, 5), [0, 9.5, 0]);
    const ini = [TORRE[0], 232, TORRE[2]];
    const tetto = (Cn) => add(Cn, [0, 4.5, 0]);
    linea(trave, 'cavo', [add(CARR_D, mul(DIR_TRAVE, -4.5)), add(CARR_D, mul(DIR_TRAVE, -3.2), [0, 3.2, 0]), tetto(CARR_D), tetto(CARR_A), add(CARR_A, mul(DIR_TRAVE, 3.2), [0, 3.2, 0])], 0.45);
    disco(trave, 'carrucola', CARR_D, ASSE_CARR, 5);
    cil(trave, 'telaio', ini, fine, 3.3);
    scatola(trave, 'telaio', add(CARR_D, [0, 6.5, 0]), [3, 3, 2.8], [DIR_TRAVE, UP, ASSE_CARR]);
    disco(trave, 'carrucola', CARR_A, ASSE_CARR, 5, { anteriore: true });
    scatola(trave, 'telaio', add(CARR_A, [0, 6.5, 0]), [3.5, 3, 2.8], [DIR_TRAVE, UP, ASSE_CARR]);
  }

  // Basamento e sedile, con l'ombra di contatto dei piedi
  const base = G('base', -5000);
  for (const s of [-1, 1]) {
    const giro = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      giro.push(P([13.5 * s + Math.cos(a) * 7, 0, 54 + Math.sin(a) * 14]));
    }
    base({ tipo: 'ombra', parte: 'ombra', pts: giro, forte: true });
  }
  cil(base, 'telaio', [-44, 2.5, -50], [0, 2.5, -50], 2.5);
  cil(base, 'telaio', [0, 2.5, -50], [0, 2.5, 34], 2.5);
  cil(base, 'telaio', [0, 3, -2], [0, 35, -2], 3);
  scatola(base, 'telaio', [0, 35.6, -2], [11, 0.8, 11]);
  scatola(base, 'sedile', [0, 40.2, -2], [17, 3.8, 17.5], undefined, { sedile: true });

  // Montante del fermo cosce (passa tra le gambe)
  const fermo = G('fermo', cam.prof([0, 34, 32]));
  cil(fermo, 'telaio', [0, 2.5, 32], [0, 63, 32], 2.3);

  const L = ps.lato;
  const s0 = -1, s1 = 1; // s0 = lato vicino a chi guarda
  const media = (...p) => mul(add(...p), 1 / p.length);

  // Gambe
  for (const s of [s1, s0]) {
    const { Hj, K, A } = L[s];
    const d = cam.prof(media(Hj, K, A));
    const g = G(s === s0 ? 'gambaV' : 'gambaL', d);
    corpo(g, 'pelle', [[Hj, 8.8], [mix(Hj, K, 0.45), 7.8], [K, 5.8]]);
    corpo(g, 'pantaloncini', [[Hj, 9.1], [mix(Hj, K, 0.38), 8.4]]);
    corpo(g, 'pelle', [[K, 5.6], [add(mix(K, A, 0.3), [0, 0, -2.6]), 6.2], [A, 3.5]]);
    corpo(g, 'scarpa', [[add(A, [0, -1, -0.5]), 4.2], [[A[0], 3.6, 42], 3.6], [[A[0] + 1.5 * s, 3.8, 58], 4.2], [[A[0] + 2 * s, 3.4, 65], 3.2]], { asse: false });
  }

  // Rulli del fermo cosce, sopra le gambe
  const rulli = G('rulli', 1e4);
  cil(rulli, 'cromo', [-19, 63, 32], [19, 63, 32], 1.4);
  for (const s of [1, -1]) cil(rulli, 'rullo', [4.5 * s, 63, 32], [18.5 * s, 63, 32], 4.7, { rullo: s });

  // Busto, collo, testa
  const { T, u } = ps;
  const dBusto = cam.prof(T(0, 30, 0));
  const busto = G('busto', dBusto);
  {
    corpo(busto, 'pantaloncini', [[T(-8, 3.5, -1), 9.6], [T(8, 3.5, -1), 9.6], [T(0, 5, 2.5), 9], [T(-5.5, 16, 1), 11], [T(5.5, 16, 1), 11]], { asse: false });
    corpo(busto, 'maglia', [[T(-5.5, 15, 1), 11.4], [T(5.5, 15, 1), 11.4], [T(-8, 29, 2), 12.6], [T(8, 29, 2), 12.6], [T(-9.5, 37.5, 3.2), 11.6], [T(9.5, 37.5, 3.2), 11.6], [T(-13, 43.5, -1), 8.6], [T(13, 43.5, -1), 8.6]], { asse: false });
    const sl = s0;
    muscolo(busto, [T(sl * 16.5, 40.5, -3), T(sl * 19.6, 34, -3), T(sl * 19.4, 26, -3.4), T(sl * 16.5, 18, -3.6), T(sl * 13.2, 12.5, -2.5), T(sl * 13.8, 20, 2), T(sl * 16.6, 29, 3), T(sl * 17.6, 36.5, 1.5)], { nome: 'dorsali' });
    const { collo, testa, tu, tf } = ps;
    corpo(busto, 'pelle', [[collo, 5.4], [add(collo, mul(tu, 7)), 4.9]]);
    corpo(busto, 'capelli', [[add(testa, mul(tu, 1.8), mul(tf, -1.6)), 10.3], [add(testa, mul(tf, -4.2), mul(tu, -3.2)), 8.6]], { asse: false });
    corpo(busto, 'pelle', [[add(testa, mul(tu, -0.6), mul(tf, 1.2)), 9.7], [add(testa, mul(tu, -6), mul(tf, 3.6)), 6.6], [add(testa, mul(tf, 10.6), mul(tu, -1.6)), 1.5]], { asse: false, viso: true });
    corpo(busto, 'pelle', [[add(testa, mul(X, s0 * 9.6), mul(tf, -1.2), mul(tu, -1)), 2.2]], { asse: false, orecchio: true, dettaglio: true });
  }

  // Braccia: il lontano dietro il busto, il vicino davanti al busto ma dietro la sbarra.
  const dSb = cam.prof(ps.sb);
  for (const s of [s1, s0]) {
    const { S, E, W } = L[s];
    let d = cam.prof(media(S, E, W));
    d = s === s0 ? Math.min(Math.max(d, dBusto + 1), dSb - 0.5) : Math.min(d, dBusto - 1);
    const g = G(s === s0 ? 'braccioV' : 'braccioL', d);
    corpo(g, 'pelle', [[S, 6.3], [mix(S, E, 0.4), 5.0], [E, 3.9]]);
    corpo(g, 'pelle', [[E, 3.9], [mix(E, W, 0.3), 4.3], [W, 2.7]]);
    const dir = nrm(sub(E, S));
    const ant = nrm(sub(ps.f, mul(dir, dot(ps.f, dir))));
    const bic = [[add(mix(S, E, 0.3), mul(ant, 2.2)), 3.0], [add(mix(S, E, 0.56), mul(ant, 2.8)), 3.7], [add(mix(S, E, 0.84), mul(ant, 1.9)), 2.6]];
    corpo(g, 'muscolo', bic, { nome: 'bicipiti', dettaglio: true, asse: false });
    corpo(g, 'maglia', [[add(S, [0, 0.6, 0]), 6.6], [mix(S, E, 0.34), 5.7]]);
  }

  // Cavo che scende, sbarra, mani
  const sbarra = G('sbarra', dSb);
  {
    const c = ps.sb;
    linea(sbarra, 'cavo', [add(CARR_A, mul(DIR_TRAVE, -0.5), [0, -4.4, 0]), add(c, [0, 2.6, 0])], 0.45);
    corpo(sbarra, 'cromo', [[add(c, [0, 1.8, 0]), 1.5]], { asse: false, gancio: true });
    cil(sbarra, 'cromo', add(c, [-46, 0, 0]), add(c, [46, 0, 0]), 1.4);
    for (const s of [-1, 1]) {
      const fineS = add(c, [59 * s, -5.5, 0]);
      cil(sbarra, 'cromo', add(c, [45.5 * s, 0, 0]), fineS, 1.4);
      cil(sbarra, 'impugnatura', add(c, [33 * s, 0, 0]), add(c, [46 * s, 0, 0]), 1.95);
      cil(sbarra, 'impugnatura', add(c, [46.5 * s, -0.2, 0]), add(fineS, [-1 * s, 0.4, 0]), 1.95);
    }
  }
  for (const s of [s1, s0]) {
    const { W, G: Gp } = L[s];
    const g = G(s === s0 ? 'manoV' : 'manoL', dSb + (s === s0 ? 0.6 : 0.3));
    const verso = nrm(sub(W, Gp));
    corpo(g, 'pelle', [[W, 2.8], [add(Gp, mul(verso, 3.6)), 3.6], [add(Gp, [2.6, 0.8, 1.2]), 3.0], [add(Gp, [-2.6, 0.8, 1.2]), 3.0]], { asse: false, mano: true });
  }

  lista.sort((a, b) => prof.get(a.gruppo) - prof.get(b.gruppo) || a.n - b.n);

  const ancore = {
    fermo: P([16, 66, 32]),
    sbarra: P(add(ps.sb, [-55, -3, 0])),
    carrucola: P(add(CARR_A, [0, -3, 0])),
    cavo: P(mix(add(CARR_A, [0, -5, 0]), ps.sb, 0.35)),
    pacco: P([TORRE[0] - 14, Y0 + 4 * PASSO, TORRE[2] + 6.5]),
    perno: P([TORRE[0] + 3, Y0 + PERNO * PASSO + SPESS / 2 + sollevo, TORRE[2] + 14]),
    sedile: P([-12, 40, 15.5]),
    dorsali: P(T(s0 * 18.6, 28, -1)),
    bicipiteV: P(add(mix(L[s0].S, L[s0].E, 0.56), mul(ps.f, 3))),
    bicipiteL: P(add(mix(L[s1].S, L[s1].E, 0.56), mul(ps.f, 3))),
    petto: P(SBARRA_BASSA),
    sbarraOra: P(ps.sb),
    gomitoV: P(L[s0].E),
  };
  return { prims: lista, ancore, posa: ps };
}

// Percorsi della sbarra e del gomito vicino, per la cronofotografia.
export function percorsi(cam, passi = 24) {
  const sb = [], gom = [];
  for (let i = 0; i <= passi; i++) {
    const ps = posa(i / passi);
    const p = cam.proj(ps.sb), e = cam.proj(ps.lato[-1].E);
    sb.push([p.x, p.y]); gom.push([e.x, e.y]);
  }
  return { sb, gom };
}
