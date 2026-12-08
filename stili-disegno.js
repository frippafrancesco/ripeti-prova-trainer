// I tre modi di disegnare la stessa scena (vedi stili-scena.js).
// Ogni funzione riceve le primitive già proiettate e restituisce il markup SVG della scena:
// solo numeri e colori scritti qui, nessun testo che arrivi da fuori.

const f1 = (n) => Math.round(n * 10) / 10;
const poli = (pts) => 'M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';
const spezzata = (pts) => 'M' + pts.map((p) => f1(p[0]) + ' ' + f1(p[1])).join('L');

// Curva chiusa morbida (Catmull-Rom) per le sagome dei muscoli.
function morbida(P) {
  const n = P.length;
  let d = `M${f1(P[0][0])} ${f1(P[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d + 'Z';
}
const forma = (p) => (p.tipo === 'muscolo' ? morbida(p.pts) : poli(p.pts));

function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function misto(a, b, t) {
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

const CORPO = new Set(['gambaV', 'gambaL', 'busto', 'braccioV', 'braccioL', 'manoV', 'manoL']);
const raggruppa = (prims) => {
  const out = [];
  for (const p of prims) {
    const last = out[out.length - 1];
    if (last && last.nome === p.gruppo) last.prims.push(p);
    else out.push({ nome: p.gruppo, prims: [p] });
  }
  return out;
};

// Direzione della luce sullo schermo (da in alto a sinistra).
const LUCE2 = [-0.55, -0.83];

// ======================= A. Figura con volume =======================

const TONI_A = {
  pelle: ['#F3ECE2', '#CDC3B6', '#857C72', '#A79D91'],
  maglia: ['#97A0AC', '#6B7480', '#353B43', '#545C66'],
  pantaloncini: ['#5D626B', '#3E4249', '#1D1F23', '#30333A'],
  scarpa: ['#767B84', '#474B52', '#202226', '#373A40'],
  capelli: ['#64544A', '#3E332C', '#1C1714', '#302722'],
  telaio: ['#858B95', '#555A63', '#26292E', '#40444B'],
  cromo: ['#FFFFFF', '#BFC5CD', '#4C5159', '#8D939C'],
  sedile: ['#5E626A', '#33363C', '#131416', '#27292E'],
  rullo: ['#5E626A', '#33363C', '#131416', '#27292E'],
  impugnatura: ['#4B4F56', '#2A2C31', '#101113', '#202226'],
  piastra: ['#8A9099', '#555A62', '#2B2E33', '#40444A'],
  perno: ['#FFE6B3', '#FFB547', '#B5700F', '#D88D26'],
  carrucola: ['#FFFFFF', '#BFC5CD', '#4C5159', '#8D939C'],
  manubrio: ['#7D838D', '#4A4E56', '#1E2024', '#33363C'],
  tappetino: ['#47505C', '#323840', '#1C1F24', '#2A2F36'],
};
export const ACCENTO_A = '#FFB547';

export function disegnaA(prims, { id, intensita = 0.6, muscoli = true } = {}) {
  const defs = [];
  const corpo = [];
  let g = 0;
  const lin = (a, b, stops) => {
    const nome = `${id}l${g++}`;
    defs.push(`<linearGradient id="${nome}" gradientUnits="userSpaceOnUse" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`);
    return `url(#${nome})`;
  };
  const rad = (pts, toni) => {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const w = x1 - x0, h = y1 - y0, r = Math.max(w, h) * 0.78;
    const nome = `${id}r${g++}`;
    defs.push(`<radialGradient id="${nome}" gradientUnits="userSpaceOnUse" cx="${f1(x0 + w * 0.36)}" cy="${f1(y0 + h * 0.3)}" r="${f1(r)}"><stop offset="0" stop-color="${toni[0]}"/><stop offset=".45" stop-color="${toni[1]}"/><stop offset=".9" stop-color="${toni[2]}"/><stop offset="1" stop-color="${toni[3]}"/></radialGradient>`);
    return `url(#${nome})`;
  };
  const traverso = (a, b, R, toni, lucido) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    let n = [-dy / L, dx / L];
    if (n[0] * LUCE2[0] + n[1] * LUCE2[1] < 0) n = [-n[0], -n[1]];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const p1 = [m[0] + n[0] * R, m[1] + n[1] * R], p2 = [m[0] - n[0] * R, m[1] - n[1] * R];
    const stops = lucido
      ? [[0, toni[2]], [0.2, toni[0]], [0.42, toni[1]], [0.78, toni[2]], [1, toni[3]]]
      : [[0, toni[1]], [0.22, toni[0]], [0.58, toni[1]], [0.9, toni[2]], [1, toni[3]]];
    return lin(p1, p2, stops);
  };

  for (const p of prims) {
    const toni = TONI_A[p.parte];
    if (p.tipo === 'ombra') {
      const nome = `${id}om`;
      if (!defs.length || !defs[0].includes(nome)) defs.unshift(`<radialGradient id="${nome}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset=".6" stop-color="#000" stop-opacity=".28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`);
      corpo.push(`<path d="${poli(p.pts)}" fill="url(#${nome})"${p.forte ? ' opacity=".9"' : ''}/>`);
    } else if (p.tipo === 'muscolo' || p.parte === 'muscolo') {
      if (!muscoli) continue;
      const op = 0.4 + 0.55 * intensita;
      corpo.push(`<path d="${forma(p)}" fill="${ACCENTO_A}" fill-opacity="${f1(op * 0.85)}" filter="url(#${id}bagliore)"/>`);
    } else if (p.tipo === 'corpo') {
      let fill;
      if (p.parte === 'cromo') fill = rad(p.pts, toni);
      else if (p.asse) fill = traverso(p.asse.a, p.asse.b, p.asse.R, toni, false);
      else fill = rad(p.pts, toni);
      corpo.push(`<path d="${poli(p.pts)}" fill="${fill}"/>`);
      if (p.orecchio) corpo.push(`<path d="${poli(p.pts)}" fill="none" stroke="${toni[2]}" stroke-opacity=".5" stroke-width=".8"/>`);
    } else if (p.tipo === 'cil') {
      const lucido = p.parte === 'cromo' || p.parte === 'carrucola';
      corpo.push(`<path d="${poli(p.pts)}" fill="${traverso(p.a, p.b, p.R, toni, lucido || p.parte === 'perno')}"/>`);
      if (p.R > 2) corpo.push(`<path d="${poli(p.tappo)}" fill="${misto(toni[1], toni[0], 0.25)}"/>`);
    } else if (p.tipo === 'box') {
      for (const fa of p.facce) {
        let c = misto(toni[2], toni[0], Math.min(1, fa.luce * 1.05));
        if (p.sollevata && fa.su) c = misto(c, ACCENTO_A, 0.25);
        corpo.push(`<path d="${poli(fa.pts)}" fill="${c}" stroke="${c}" stroke-width=".5" stroke-linejoin="round"/>`);
      }
      if (p.piastra !== undefined && p.facce.length) {
        const fr = p.facce.find((x) => !x.su && x.luce > 0.3) || p.facce[0];
        corpo.push(`<path d="${spezzata([fr.pts[0], fr.pts[1]])}" stroke="#ffffff" stroke-opacity=".12" stroke-width=".6"/>`);
      }
    } else if (p.tipo === 'disco') {
      corpo.push(`<path d="${poli(p.pts)}" fill="${rad(p.pts, toni)}" stroke="#1a1c20" stroke-width=".6"/>`);
      corpo.push(`<circle cx="${f1(p.mozzo.x)}" cy="${f1(p.mozzo.y)}" r="${f1(p.mozzo.r)}" fill="#2a2d33"/>`);
    } else if (p.tipo === 'linea') {
      corpo.push(`<path d="${spezzata(p.pts)}" fill="none" stroke="#C9CED6" stroke-width="${f1(Math.max(0.9, p.w))}" stroke-linejoin="round" stroke-linecap="round"/>`);
    }
  }
  return `<defs>${defs.join('')}</defs>${corpo.join('')}`;
}

export function defsA(id) {
  return `<filter id="${id}bagliore" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;
}

// ======================= B. Illustrazione tecnica =======================

export const INCHIOSTRO_B = '#1C2228';
export const ACCENTO_B = '#EF5A26';
const RIEMPI_B = {
  pelle: '#FFFFFF', maglia: '#FFFFFF', pantaloncini: '#D5DBE0', scarpa: '#5E676F', capelli: '#5E676F',
  telaio: '#C7CDD3', cromo: '#F5F7F8', sedile: '#454D55', rullo: '#454D55', impugnatura: '#454D55',
  carrucola: '#F5F7F8', perno: '#1C2228', muscolo: ACCENTO_B,
};

export function disegnaB(prims, { linea = 1.6, muscoli = true } = {}) {
  const out = [];
  const ink = INCHIOSTRO_B;
  for (const gr of raggruppa(prims)) {
    if (CORPO.has(gr.nome)) {
      const pieni = gr.prims.filter((p) => !p.dettaglio && p.tipo !== 'muscolo');
      out.push('<g>');
      for (const p of pieni) out.push(`<path d="${poli(p.pts)}" fill="${ink}" stroke="${ink}" stroke-width="${linea * 2}" stroke-linejoin="round"/>`);
      for (const p of pieni) out.push(`<path d="${poli(p.pts)}" fill="${RIEMPI_B[p.parte]}"/>`);
      for (const p of gr.prims) {
        if (p.tipo === 'muscolo' || p.parte === 'muscolo') { if (muscoli) out.push(`<path d="${forma(p)}" fill="${ACCENTO_B}" stroke="${ink}" stroke-width=".9" stroke-linejoin="round"/>`); }
        else if (p.orecchio) out.push(`<path d="${poli(p.pts)}" fill="#fff" stroke="${ink}" stroke-width=".9"/>`);
      }
      out.push('</g>');
      continue;
    }
    for (const p of gr.prims) {
      if (p.tipo === 'ombra') out.push(`<path d="${poli(p.pts)}" fill="${p.forte ? '#D2D8DD' : '#E6EAED'}"/>`);
      else if (p.tipo === 'cil') {
        if (p.R < 1.25) {
          out.push(`<line x1="${f1(p.a[0])}" y1="${f1(p.a[1])}" x2="${f1(p.b[0])}" y2="${f1(p.b[1])}" stroke="${ink}" stroke-width="${f1(p.R * 2 + 1.2)}"/>`);
          out.push(`<line x1="${f1(p.a[0])}" y1="${f1(p.a[1])}" x2="${f1(p.b[0])}" y2="${f1(p.b[1])}" stroke="#fff" stroke-width="${f1(Math.max(0.4, p.R * 2 - 0.6))}"/>`);
          continue;
        }
        const c = RIEMPI_B[p.parte];
        out.push(`<path d="${poli(p.pts)}" fill="${c}" stroke="${ink}" stroke-width="1.1" stroke-linejoin="round"/>`);
        out.push(`<path d="${poli(p.tappo)}" fill="${p.parte === 'cromo' || p.parte === 'telaio' ? '#E9ECEF' : misto(c, '#ffffff', 0.18)}" stroke="${ink}" stroke-width=".9"/>`);
      } else if (p.tipo === 'box') {
        for (const fa of p.facce) {
          let c;
          if (p.parte === 'piastra') c = misto('#98A1AA', '#E4E8EB', fa.luce);
          else if (p.parte === 'sedile') c = misto('#30373D', '#626B73', fa.luce);
          else c = misto('#A5ADB5', '#DCE1E5', fa.luce);
          out.push(`<path d="${poli(fa.pts)}" fill="${c}" stroke="${ink}" stroke-width="${p.parte === 'piastra' ? 0.8 : 1.1}" stroke-linejoin="round"/>`);
        }
      } else if (p.tipo === 'disco') {
        out.push(`<path d="${poli(p.pts)}" fill="#F5F7F8" stroke="${ink}" stroke-width="1.1"/>`);
        out.push(`<circle cx="${f1(p.mozzo.x)}" cy="${f1(p.mozzo.y)}" r="${f1(p.mozzo.r)}" fill="none" stroke="${ink}" stroke-width=".9"/>`);
      } else if (p.tipo === 'linea') {
        out.push(`<path d="${spezzata(p.pts)}" fill="none" stroke="${ink}" stroke-width="1.1" stroke-linejoin="round"/>`);
      } else if (p.tipo === 'corpo') {
        out.push(`<path d="${poli(p.pts)}" fill="#F5F7F8" stroke="${ink}" stroke-width="1"/>`);
      }
    }
  }
  return out.join('');
}

// ======================= C. Fotogramma (cianotipia in movimento) =======================

export const FONDO_C = '#1F4B8E';
export const ACCENTO_C = '#FF9479';
const RIEMPI_C = {
  pelle: '#FAFCFF', maglia: '#EEF4FF', pantaloncini: '#CBDBF4', scarpa: '#BCD0F0', capelli: '#B7CCEE',
  telaio: '#7EA2DA', cromo: '#BCD0F1', sedile: '#97B5E6', rullo: '#97B5E6', impugnatura: '#A9C2EC',
  carrucola: '#C6D8F4', perno: ACCENTO_C, muscolo: ACCENTO_C,
};

function corpoC(gr, out, separa) {
  const pieni = gr.prims.filter((p) => !p.dettaglio && p.tipo !== 'muscolo');
  for (const p of pieni) out.push(`<path d="${poli(p.pts)}" fill="${FONDO_C}" stroke="${FONDO_C}" stroke-width="${separa}" stroke-linejoin="round"/>`);
  for (const p of pieni) out.push(`<path d="${poli(p.pts)}" fill="${RIEMPI_C[p.parte]}"/>`);
}

const MOBILI = new Set(['braccioV', 'braccioL', 'manoV', 'manoL', 'sbarra']);

// fantasmi: copie a bassa opacità sopra la figura (doppia esposizione).
// contorni: pose disegnate solo col tratto, per mostrare dove arriva il gesto.
export function disegnaC(prims, { id = 'c', fantasmi = [], contorni = [], intensita = 0.6, muscoli = true } = {}) {
  const out = [];
  for (const gr of raggruppa(prims)) {
    if (CORPO.has(gr.nome)) {
      corpoC(gr, out, 2.4);
      if (muscoli) {
        for (const p of gr.prims) {
          if (p.tipo === 'muscolo' || p.parte === 'muscolo') out.push(`<path d="${forma(p)}" fill="${ACCENTO_C}" fill-opacity="${f1(0.55 + 0.45 * intensita)}"/>`);
        }
      }
      continue;
    }
    for (const p of gr.prims) {
      if (p.tipo === 'ombra') { out.push(`<path d="${poli(p.pts)}" fill="#0E2F63" fill-opacity=".45"/>`); continue; }
      const c = RIEMPI_C[p.parte] || '#9DB9E8';
      if (p.tipo === 'cil') {
        out.push(`<path d="${poli(p.pts)}" fill="${c}" stroke="${FONDO_C}" stroke-width="1.2" stroke-linejoin="round"/>`);
        if (p.R > 2.2) out.push(`<path d="${poli(p.tappo)}" fill="${misto(c, '#ffffff', 0.3)}"/>`);
      } else if (p.tipo === 'box') {
        for (const fa of p.facce) {
          const base = p.parte === 'piastra' ? misto('#7FA2DB', '#C2D5F3', fa.luce) : p.parte === 'sedile' ? misto('#86A7DF', '#B4CBEF', fa.luce) : misto('#6C93D3', '#9DBAE8', fa.luce);
          out.push(`<path d="${poli(fa.pts)}" fill="${base}" stroke="${FONDO_C}" stroke-width="${p.parte === 'piastra' ? 0.7 : 1}" stroke-linejoin="round"/>`);
        }
      } else if (p.tipo === 'disco') {
        out.push(`<path d="${poli(p.pts)}" fill="${c}" stroke="${FONDO_C}" stroke-width="1"/>`);
        out.push(`<circle cx="${f1(p.mozzo.x)}" cy="${f1(p.mozzo.y)}" r="${f1(p.mozzo.r)}" fill="${FONDO_C}"/>`);
      } else if (p.tipo === 'linea') {
        out.push(`<path d="${spezzata(p.pts)}" fill="none" stroke="#E4EDFC" stroke-width="1" stroke-linejoin="round"/>`);
      } else if (p.tipo === 'corpo') {
        out.push(`<path d="${poli(p.pts)}" fill="${c}"/>`);
      }
    }
  }
  for (const { prims: fp, opacita } of fantasmi) {
    out.push(`<g opacity="${opacita}">`);
    for (const p of fp) {
      if (!MOBILI.has(p.gruppo) || p.dettaglio || p.tipo === 'linea') continue;
      out.push(`<path d="${poli(p.pts)}" fill="#F6F9FF"/>`);
    }
    out.push('</g>');
  }
  // Contorno dell'unione delle sagome: tratto largo, poi si toglie l'interno con una maschera.
  contorni.forEach(({ prims: fp, opacita }, k) => {
    const gr = new Map();
    for (const p of fp) {
      if (!MOBILI.has(p.gruppo) || p.dettaglio || p.tipo === 'linea') continue;
      if (p.gruppo === 'sbarra' && p.tipo !== 'cil') continue;
      if (!gr.has(p.gruppo)) gr.set(p.gruppo, []);
      gr.get(p.gruppo).push(poli(p.pts));
    }
    let j = 0;
    for (const forme of gr.values()) {
      const m = `${id}c${k}_${j++}`;
      out.push(`<mask id="${m}" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="420"><rect width="400" height="420" fill="#fff"/>${forme.map((d) => `<path d="${d}" fill="#000"/>`).join('')}</mask>`);
      out.push(`<g mask="url(#${m})" opacity="${opacita}" fill="none" stroke="#F6F9FF" stroke-width="2.6" stroke-dasharray="3.2 2.6" stroke-linejoin="round">${forme.map((d) => `<path d="${d}"/>`).join('')}</g>`);
    }
  });
  return out.join('');
}

export { spezzata, morbida };
