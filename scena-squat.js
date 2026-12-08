// Squat a corpo libero in grafica A: stesso manichino, stessa luce e stessa resa della lat machine
// (scena-base.js). La persona guarda verso +z; la camera la vede di tre quarti dal fianco,
// così si leggono insieme le anche che vanno indietro e le ginocchia che seguono le punte.
// t = 0 in piedi, t = 1 in basso (cosce poco sopra la parallela, adatto a chi comincia).

import { add, mul, mix, nrm, cross, X, ik, assi, costruttore, manichino, perpendicolare, MISURE } from './scena-base.js';

export const CAMERA = { yaw: 66, pitch: 11 };

const ANCA_SU = [0, 93.5, -3];
const ANCA_GIU = [0, 57, -27];
const PIEDE_X = 20; // caviglie: poco più larghe delle spalle (spalle a ±18)
const PUNTE = 16 * Math.PI / 180; // punte appena in fuori

export function posa(t) {
  const inc = 5 + 37 * t; // il busto si inclina in avanti mentre le anche vanno indietro
  const ax = assi(-inc);
  const u = ax.u, f = ax.f;
  // Le anche scendono e arretrano; nella prima parte arretrano un po' di più (si «siede» indietro).
  const tz = Math.min(1, t * 1.15);
  const anca = [0, ANCA_SU[1] + (ANCA_GIU[1] - ANCA_SU[1]) * t, ANCA_SU[2] + (ANCA_GIU[2] - ANCA_SU[2]) * tz];
  const T = (s, du, df) => add(anca, mul(X, s), mul(u, du), mul(f, df));
  const testaInc = assi(-(inc * 0.55 - 2)); // testa in linea con la schiena, sguardo avanti e un po' in basso
  const collo = T(0, 48.5, -1);
  const testa = add(collo, mul(testaInc.u, 13.5), mul(testaInc.f, 2.2));
  // Braccia avanti per l'equilibrio: si alzano fino all'orizzontale mentre scendi.
  const phi = (62 + 28 * t) * Math.PI / 180;
  const lato = {};
  for (const s of [-1, 1]) {
    const S = T(17 * s, 44, -2);
    const dir = nrm([-0.07 * s, -Math.cos(phi), Math.sin(phi)]);
    const E = add(S, mul(dir, MISURE.omero));
    const dirA = nrm(add(dir, [0, 0.1, 0]));
    const G = add(E, mul(dirA, 31));
    const W = add(E, mul(dirA, MISURE.polso));
    const pf = [Math.sin(PUNTE) * s, 0, Math.cos(PUNTE)];
    const A = [PIEDE_X * s, MISURE.caviglia, 1];
    const Hj = T(9.5 * s, -1, 3);
    // Ginocchio: si piega verso la punta del piede (in avanti e un po' in fuori).
    const K = ik(Hj, A, MISURE.coscia, MISURE.gamba, [0.3 * s, 0, 1]);
    const polpaccio = perpendicolare(K, A, [0, 0, 1]);
    lato[s] = { S, E, W, G, Hj, K, A, pf, polpaccio, mano: { asse: X, avvolgi: [0, 0.2, 1.2] } };
  }
  return { t, u, f, T, lat: X, collo, testa, tu: testaInc.u, tf: testaInc.f, lato };
}

export function scena(t, cam) {
  const ps = posa(t);
  const k = costruttore(cam);
  const { G, P } = k;

  // Tappetino e ombre a terra
  const tap = G('tappetino', -2e6);
  k.scatola(tap, 'tappetino', [0, 0.45, 4], [33, 0.45, 64]);
  k.ombra(G('ombra', -1e6), [0, 0.95, -6], 34, 40);
  const base = G('base', -5000);
  for (const s of [-1, 1]) {
    const { A, pf } = ps.lato[s];
    const c = add(A, mul(pf, 7));
    k.ombra(base, [c[0], 0.95, c[2]], 6.5, 13, { forte: true }, 20);
  }

  const muscoliCoscia = (k2, g, s, { Hj, K }) => {
    const ant = perpendicolare(Hj, K, cross(nrm(add(K, mul(Hj, -1))), X));
    k2.corpo(g, 'muscolo', [[add(mix(Hj, K, 0.3), mul(ant, 3.2)), 5.6], [add(mix(Hj, K, 0.6), mul(ant, 3.4)), 5.4], [add(mix(Hj, K, 0.88), mul(ant, 2.2)), 3.8]], { nome: 'quadricipiti', dettaglio: true, asse: false });
  };
  const { s0 } = manichino(k, ps, {
    coscia: muscoliCoscia,
    busto: (k2, busto, sl) => {
      const { T } = ps;
      for (const s of [-sl, sl]) {
        k2.corpo(busto, 'muscolo', [[T(s * 7.5, 1, -4.6), 6.2], [T(s * 8.5, 8, -4.4), 5.8], [T(s * 10, -3, -2.6), 4.4]], { nome: 'glutei', dettaglio: true, asse: false });
      }
    },
  });

  const lista = k.ordina();
  const L = ps.lato;
  const { T, testa, tu, tf } = ps;
  const v = L[s0];
  // Piedi e ginocchia: si indica quello lontano, che in questa vista sta davanti (a destra) e ha il lato libero.
  const l = L[-s0];
  const ancore = {
    piedi: P(add(l.A, mul(l.pf, 17), [0, -4.5, 0])),
    ginocchia: P(add(l.K, mul(nrm(add(mul(l.polpaccio, -1), perpendicolare(l.Hj, l.K, [0, 0, 1]))), 5.5))),
    anche: P(T(s0 * 7, 2, -12)),
    schiena: P(T(s0 * 3, 27, -12.5)),
    sguardo: P(add(testa, mul(tf, 10.8), mul(tu, 1.5))),
    braccia: P(v.G),
  };
  return { prims: lista, ancore, posa: ps, s0 };
}

export const PARTI = [
  { chiave: 'piedi', nome: 'Piedi', cosa: 'Poco più larghi delle spalle, punte appena in fuori.' },
  { chiave: 'ginocchia', nome: 'Ginocchia', cosa: 'Seguono le punte dei piedi, mai verso l’interno.' },
  { chiave: 'anche', nome: 'Anche', cosa: 'Portale indietro, come per sederti su una sedia.' },
  { chiave: 'schiena', nome: 'Schiena', cosa: 'Dritta, petto aperto; si inclina un po’ in avanti.' },
  { chiave: 'sguardo', nome: 'Sguardo', cosa: 'Avanti, con la testa in linea con la schiena.' },
  { chiave: 'braccia', nome: 'Braccia', cosa: 'Allungale in avanti per restare in equilibrio.' },
];
