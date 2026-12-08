// Panca piana con manubri in grafica A: stesso manichino, stessa luce e stessa resa della lat machine
// (scena-base.js). La panca è lungo z, la testa verso -z; la camera la vede di tre quarti dal fianco
// e un po' dall'alto, così si vedono i manubri, i gomiti e i piedi a terra.
// t = 0 braccia distese sopra le spalle, t = 1 manubri ai lati del petto.
// I gomiti stanno su un piano a 45 gradi dal busto e gli avambracci restano verticali sotto i manubri.

import { add, mul, mix, nrm, dot, cross, X, UP, RAD, ik, costruttore, manichino, perpendicolare, MISURE } from './scena-base.js';

export const CAMERA = { yaw: 84, pitch: 27 };

const PIANO_PANCA = 44; // altezza dell'imbottitura (cm)
const ANCA = [0, PIANO_PANCA + 10.8, 0];
const U = [0, 0, -1]; // lungo la schiena, verso la testa
const F = [0, 1, 0]; // il petto guarda in alto
const GOMITI = 45 * RAD; // angolo tra braccio e busto, visto dall'alto
const PRESA = 25 * RAD; // manubri appena ruotati, nella direzione dei gomiti
const MANUBRIO = { manico: 6.2, disco: 5.2, raggio: 6 };

export function posa(t) {
  const T = (s, du, df) => add(ANCA, mul(X, s), mul(U, du), mul(F, df));
  // Testa appoggiata, mento appena verso il petto.
  const tu = nrm([0, 0.12, -1]);
  const tf = nrm(cross(X, tu));
  const collo = T(0, 48.5, -1.5);
  const testa = add(collo, mul(tu, 13.5), mul(tf, 0.6));
  // Elevazione del braccio: quasi verticale in alto, gomito poco sotto la spalla in basso.
  const beta = (76 - 96 * t) * RAD; // in basso il gomito arriva all'altezza della panca, non sotto
  const lato = {};
  for (const s of [-1, 1]) {
    const S = T(18 * s, 44, 0); // spalla a metà spessore del torace, scapole sulla panca
    const h = [Math.sin(GOMITI) * s, 0, Math.cos(GOMITI)]; // in fuori e verso i piedi
    const E = add(S, mul(h, MISURE.omero * Math.cos(beta)), mul(UP, MISURE.omero * Math.sin(beta)));
    const G = add(E, mul(UP, MISURE.avambraccio));
    const W = add(E, mul(UP, MISURE.polso));
    const asse = [Math.cos(PRESA), 0, -s * Math.sin(PRESA)];
    const versoPiedi = nrm(cross(UP, asse)); // il palmo guarda i piedi
    const avvolgi = add(mul(versoPiedi, dot(versoPiedi, [0, 0, 1]) > 0 ? 1.2 : -1.2), [0, 0.8, 0]);
    const Hj = T(9.5 * s, -1, 3);
    const A = [25 * s, MISURE.caviglia, 46];
    const pf = nrm([0.24 * s, 0, 1]);
    const K = ik(Hj, A, MISURE.coscia, MISURE.gamba, [0.25 * s, 1, 0.3]);
    const polpaccio = perpendicolare(K, A, [0, 0, 1]);
    lato[s] = { S, E, W, G, Hj, K, A, pf, polpaccio, asse, mano: { asse, avvolgi } };
  }
  return { t, u: U, f: F, T, lat: X, collo, testa, tu, tf, lato };
}

export function scena(t, cam) {
  const ps = posa(t);
  const k = costruttore(cam);
  const { G, P, cil, scatola } = k;
  const L = ps.lato;

  // Ombre a terra
  k.ombra(G('ombra', -1e6), [0, 0, -18], 46, 82);
  const base = G('base', -6000);
  for (const s of [-1, 1]) {
    const { A, pf } = L[s];
    const c = add(A, mul(pf, 7));
    k.ombra(base, [c[0], 0, c[2]], 6.5, 13, { forte: true }, 20);
  }

  // Panca: due piedi a T, trave, montanti e imbottitura.
  for (const z of [-70, 10]) {
    cil(base, 'telaio', [-21, 2.5, z], [21, 2.5, z], 2.5);
    cil(base, 'telaio', [0, 3, z], [0, 36, z], 2.6);
  }
  cil(base, 'telaio', [0, 36.5, -76], [0, 36.5, 16], 2.4);
  const imb = G('imbottitura', -5000);
  scatola(imb, 'telaio', [0, 38.3, -30], [11, 0.9, 46]);
  scatola(imb, 'sedile', [0, PIANO_PANCA - 3.4, -30], [14, 3.4, 51], undefined, { sedile: true });

  // Persona. Il braccio lontano sta dietro il busto, ma l'avambraccio e il manubrio in alto
  // passano sopra il petto: avambracci in gruppi a sé, con la profondità del loro centro.
  const { s0, dBusto } = manichino(k, ps, {
    avambracci: true,
    prof: {
      avambraccio: (vicino, d, dB) => (vicino ? Math.max(d, dB + 1.5) : d),
      mano: (vicino, d) => d + 0.2,
    },
    busto: (k2, busto, sl) => {
      const { T } = ps;
      for (const s of [-sl, sl]) {
        k2.muscolo(busto, [T(s * 2.2, 41.5, 12.6), T(s * 2.2, 27.5, 14.2), T(s * 8, 23.5, 15.2), T(s * 14.5, 27, 13.6), T(s * 18.5, 37.5, 9.4), T(s * 15, 42.5, 10.2), T(s * 8.5, 43.5, 11.6)], { nome: 'pettorali' });
      }
    },
    braccio: (k2, g, s, l, vicino) => {
      // Tricipiti: dietro il braccio, dalla parte opposta all'avambraccio, un po' verso l'esterno.
      const { S, E } = l;
      const dietro = perpendicolare(S, E, add(mul(UP, -0.6), mul(X, 0.8 * s)));
      k2.corpo(g, 'muscolo', [[add(mix(S, E, 0.42), mul(dietro, 2.4)), 3.6], [add(mix(S, E, 0.72), mul(dietro, 2.2)), 3.2], [add(mix(S, E, 0.92), mul(dietro, 1.4)), 2.4]], { nome: 'tricipiti', dettaglio: true, asse: false });
    },
    spalla: (k2, g, s, l) => {
      // Deltoide anteriore: davanti alla spalla, verso il petto.
      const { S, E } = l;
      k2.corpo(g, 'muscolo', [[add(S, mul(F, 3.6), mul(X, 0.6 * s), [0, 0, 0.6]), 3.9], [add(mix(S, E, 0.22), mul(F, 2.6)), 3.0]], { nome: 'deltoidi', dettaglio: true, asse: false });
    },
  });

  // Manubri: manico in mano, un disco per parte. Ogni pezzo ha la sua profondità,
  // così il disco vicino copre il pugno e quello lontano gli passa dietro.
  for (const s of [-1, 1]) {
    const { G: Gp, asse } = L[s];
    const m = MANUBRIO;
    const nome = s === s0 ? 'mbV' : 'mbL';
    const gm = G(nome + 'm', cam.prof(Gp) - 0.1);
    cil(gm, 'cromo', add(Gp, mul(asse, -m.manico)), add(Gp, mul(asse, m.manico)), 1.5);
    for (const v of [-1, 1]) {
      const a = add(Gp, mul(asse, v * m.manico)), b = add(Gp, mul(asse, v * (m.manico + m.disco)));
      const gd = G(`${nome}d${v}`, cam.prof(mix(a, b, 0.5)) + (dot(mul(asse, v), cam.w) > 0 ? 3 : -3));
      cil(gd, 'manubrio', a, b, m.raggio);
    }
  }

  const lista = k.ordina();
  const v = L[s0];
  const { T } = ps;
  const ancore = {
    manubri: P(add(v.G, mul(v.asse, (dot(v.asse, cam.w) > 0 ? 1 : -1) * (MANUBRIO.manico + MANUBRIO.disco * 0.6)), [0, MANUBRIO.raggio * 0.6, 0])),
    panca: P([s0 * 14, PIANO_PANCA - 4, -74]),
    piedi: P(add(v.A, mul(v.pf, 15), [0, -4, 0])),
    scapole: P(T(s0 * 15, 40, -7.5)),
    gomiti: P(add(v.E, [0, -2, 0])),
  };
  return { prims: lista, ancore, posa: ps, s0, dBusto };
}

export const PARTI = [
  { chiave: 'manubri', nome: 'Manubri', cosa: 'Due leggeri: meglio cominciare con poco peso.' },
  { chiave: 'panca', nome: 'Panca', cosa: 'Sdraiati con testa, spalle e glutei appoggiati.' },
  { chiave: 'piedi', nome: 'Piedi a terra', cosa: 'Ben piantati e fermi per tutta la serie.' },
  { chiave: 'scapole', nome: 'Scapole', cosa: 'Stringile un poco e tienile ferme sulla panca.' },
  { chiave: 'gomiti', nome: 'Gomiti', cosa: 'A circa 45 gradi dal busto, mai aperti a croce.' },
];
