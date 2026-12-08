// Scena 3D minima della Lat machine con la persona seduta, proiettata in 2D.
// Tutto è costruito con sfere, cilindri e scatole; le sfere si uniscono con l'inviluppo
// convesso dei loro cerchi proiettati, così braccia e gambe hanno spessore variabile.
// Le tre direzioni grafiche usano la stessa scena: cambia solo il modo di disegnarla.
// Misure in centimetri. x = di lato, y = in alto, z = verso il davanti della persona.

import {
  add, sub, mul, dot, nrm, cross, mix, UP, X, camera, easeSin, ik, assi, costruttore, manichino,
} from './scena-base.js';

export { camera };

// Punti estremi della scena, per inquadrarla.
export const ESTREMI_SERIE = [
  [-47, 0, -50], [-47, 176, -50], [-60, 150, 5], [60, 150, 5], [16, 0, 68], [-16, 0, 68], [3, 176, 8],
];
export const ESTREMI = [
  [-47, 0, -50], [-47, 236, -50], [-1, 236, -50], [3, 233, 12],
  [-60, 152, 5], [60, 152, 5], [16, 0, 68], [-16, 0, 68], [-20, 0, 40],
];

// ---------- Posa ----------

// Ciclo di 3 secondi: tirata in 1 s, ritorno controllato in 2 s.
export function fase(sec) {
  const c = ((sec % 3) + 3) % 3;
  if (c < 1) return { t: easeSin(c), tirando: true };
  return { t: 1 - easeSin((c - 1) / 2), tirando: false };
}

const ANCA = [0, 54, -6];
const SBARRA_ALTA = [0, 158, 5];
const SBARRA_BASSA = (() => {
  const { u, f } = assi(16);
  return add(ANCA, mul(u, 36), mul(f, 15.5));
})();
const PRESA = 41;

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
  const k = costruttore(cam);
  const { G, P, cil, linea, scatola, disco } = k;

  // Ombra a terra
  k.ombra(G('ombra', -1e6), [-12, 0, -6], 62, 66);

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
  for (const s of [-1, 1]) k.ombra(base, [13.5 * s, 0, 54], 7, 14, { forte: true }, 20);
  cil(base, 'telaio', [-44, 2.5, -50], [0, 2.5, -50], 2.5);
  cil(base, 'telaio', [0, 2.5, -50], [0, 2.5, 34], 2.5);
  cil(base, 'telaio', [0, 3, -2], [0, 35, -2], 3);
  scatola(base, 'telaio', [0, 35.6, -2], [11, 0.8, 11]);
  scatola(base, 'sedile', [0, 40.2, -2], [17, 3.8, 17.5], undefined, { sedile: true });

  // Montante del fermo cosce (passa tra le gambe)
  const fermo = G('fermo', cam.prof([0, 34, 32]));
  cil(fermo, 'telaio', [0, 2.5, 32], [0, 63, 32], 2.3);

  // La persona: braccio vicino davanti al busto ma dietro la sbarra, mani sopra la sbarra.
  const dSb = cam.prof(ps.sb);
  const { s0, s1 } = manichino(k, ps, {
    prof: {
      braccio: (vicino, d, dBusto) => (vicino ? Math.min(Math.max(d, dBusto + 1), dSb - 0.5) : Math.min(d, dBusto - 1)),
      mano: (vicino) => dSb + (vicino ? 0.6 : 0.3),
    },
    busto: (k2, busto, sl) => {
      const { T } = ps;
      k2.muscolo(busto, [T(sl * 16.5, 40.5, -3), T(sl * 19.6, 34, -3), T(sl * 19.4, 26, -3.4), T(sl * 16.5, 18, -3.6), T(sl * 13.2, 12.5, -2.5), T(sl * 13.8, 20, 2), T(sl * 16.6, 29, 3), T(sl * 17.6, 36.5, 1.5)], { nome: 'dorsali' });
    },
    braccio: (k2, g, s, { S, E }) => {
      const dir = nrm(sub(E, S));
      const ant = nrm(sub(ps.f, mul(dir, dot(ps.f, dir))));
      const bic = [[add(mix(S, E, 0.3), mul(ant, 2.2)), 3.0], [add(mix(S, E, 0.56), mul(ant, 2.8)), 3.7], [add(mix(S, E, 0.84), mul(ant, 1.9)), 2.6]];
      k2.corpo(g, 'muscolo', bic, { nome: 'bicipiti', dettaglio: true, asse: false });
    },
  });

  // Rulli del fermo cosce, sopra le gambe
  const rulli = G('rulli', 1e4);
  cil(rulli, 'cromo', [-19, 63, 32], [19, 63, 32], 1.4);
  for (const s of [1, -1]) cil(rulli, 'rullo', [4.5 * s, 63, 32], [18.5 * s, 63, 32], 4.7, { rullo: s });

  // Cavo che scende, sbarra
  const sbarra = G('sbarra', dSb);
  {
    const c = ps.sb;
    linea(sbarra, 'cavo', [add(CARR_A, mul(DIR_TRAVE, -0.5), [0, -4.4, 0]), add(c, [0, 2.6, 0])], 0.45);
    k.corpo(sbarra, 'cromo', [[add(c, [0, 1.8, 0]), 1.5]], { asse: false, gancio: true });
    cil(sbarra, 'cromo', add(c, [-46, 0, 0]), add(c, [46, 0, 0]), 1.4);
    for (const s of [-1, 1]) {
      const fineS = add(c, [59 * s, -5.5, 0]);
      cil(sbarra, 'cromo', add(c, [45.5 * s, 0, 0]), fineS, 1.4);
      cil(sbarra, 'impugnatura', add(c, [33 * s, 0, 0]), add(c, [46 * s, 0, 0]), 1.95);
      cil(sbarra, 'impugnatura', add(c, [46.5 * s, -0.2, 0]), add(fineS, [-1 * s, 0.4, 0]), 1.95);
    }
  }

  const lista = k.ordina();
  const L = ps.lato;
  const { T } = ps;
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
