// Modelado por campos de distancia: volúmenes suaves -> malla cerrada -> facetas.
// Sin dependencias. Lo usa generar_modelos.mjs; no se carga en la web.

export const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

const smin = (a, b, k) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

// Matriz de rotación desde ángulos (grados) en orden Z·Y·X.
function rot(rx = 0, ry = 0, rz = 0) {
  const [a, b, c] = [rx, ry, rz].map((g) => (g * Math.PI) / 180);
  const [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
  return [
    cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa,
    sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa,
    -sb, cb * sa, cb * ca,
  ];
}

export class Escultura {
  constructor() { this.piezas = []; this.relieve = null; }

  // Elipsoide de centro c y radios r, girado en grados.
  bulto(c, r, { k = 0.12, giro = [0, 0, 0], mat = 0, par = false, resta = false } = {}) {
    const lados = par ? [1, -1] : [1];
    for (const s of lados) {
      const m = rot(giro[0] * s, giro[1] * s, giro[2]);
      this.piezas.push({ t: 0, c: [c[0], c[1], c[2] * s], r, m, k, mat, resta, R: Math.max(...r) });
    }
    return this;
  }

  // Tramo redondeado de radio variable; `pts` = [[x,y,z,radio], ...].
  tubo(pts, { k = 0.08, kk = 0.05, mat = 0, par = false, resta = false, plano = 1 } = {}) {
    const lados = par ? [1, -1] : [1];
    for (const s of lados) {
      for (let i = 0; i + 1 < pts.length; i += 1) {
        const [a, b] = [pts[i], pts[i + 1]];
        const A = [a[0], a[1], a[2] * s];
        const B = [b[0], b[1], b[2] * s];
        const d = V.sub(B, A);
        this.piezas.push({ t: 1, a: A, d, q: V.dot(d, d) || 1e-9, r1: a[3], r2: b[3], k: i ? kk : k, mat, resta, plano });
      }
    }
    return this;
  }

  // Curva de Catmull-Rom por los puntos dados, repartida en n tramos.
  curva(pts, n, opciones) {
    const out = [];
    const m = pts.length - 1;
    for (let i = 0; i <= n; i += 1) {
      const u = (i / n) * m;
      const j = Math.min(Math.floor(u), m - 1);
      const t = u - j;
      const p = [pts[Math.max(j - 1, 0)], pts[j], pts[j + 1], pts[Math.min(j + 2, m)]];
      out.push([0, 1, 2, 3].map((c) => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t
        + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t
        + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t * t * t)));
    }
    return this.tubo(out, opciones);
  }

  distPieza(p, x, y, z) {
    if (p.t === 0) {
      const dx = x - p.c[0]; const dy = y - p.c[1]; const dz = z - p.c[2];
      const m = p.m;
      const lx = (m[0] * dx + m[3] * dy + m[6] * dz) / p.r[0];
      const ly = (m[1] * dx + m[4] * dy + m[7] * dz) / p.r[1];
      const lz = (m[2] * dx + m[5] * dy + m[8] * dz) / p.r[2];
      const k0 = Math.sqrt(lx * lx + ly * ly + lz * lz);
      const k1 = Math.hypot(lx / p.r[0], ly / p.r[1], lz / p.r[2]);
      return k1 < 1e-9 ? -Math.min(...p.r) : (k0 * (k0 - 1)) / k1;
    }
    const dx = x - p.a[0]; const dy = y - p.a[1]; const dz = z - p.a[2];
    let h = (dx * p.d[0] + dy * p.d[1] + dz * p.d[2]) / p.q;
    h = h < 0 ? 0 : h > 1 ? 1 : h;
    return Math.hypot(dx - h * p.d[0], dy - h * p.d[1], dz - h * p.d[2]) - (p.r1 + (p.r2 - p.r1) * h);
  }

  dist(x, y, z) {
    let d = 1e3;
    for (const p of this.piezas) {
      // Cota inferior barata: si la pieza queda lejos, no puede cambiar el resultado.
      const lejos = p.t === 0
        ? Math.hypot(x - p.c[0], y - p.c[1], z - p.c[2]) - p.R
        : Math.hypot(x - p.a[0] - p.d[0] / 2, y - p.a[1] - p.d[1] / 2, z - p.a[2] - p.d[2] / 2) - Math.sqrt(p.q) / 2 - Math.max(p.r1, p.r2);
      if (lejos > (p.resta ? p.k - d : d + p.k)) continue;
      const e = this.distPieza(p, x, y, z);
      if (p.resta) { if (-e > d - p.k) d = -smin(-d, e, p.k); } else if (e < d + p.k) d = smin(d, e, p.k);
    }
    return this.relieve ? d + this.relieve(x, y, z, d) : d;
  }

  // Punto de la superficie que se encuentra al entrar desde `p` hacia -z.
  apoyo([x, y, z], hondo = 0) {
    let q = z; while (q > 0 && this.dist(x, y, q) > 0) q -= 0.002;
    return [x, y, q - hondo];
  }

  material(x, y, z) {
    let mejor = 1e3; let mat = 0;
    for (const p of this.piezas) {
      if (p.resta) continue;
      const e = this.distPieza(p, x, y, z) - (p.mat ? 0.006 : 0);
      if (e < mejor) { mejor = e; mat = p.mat; }
    }
    return mat;
  }

  normal(x, y, z, e = 0.004) {
    return V.norm([
      this.dist(x + e, y, z) - this.dist(x - e, y, z),
      this.dist(x, y + e, z) - this.dist(x, y - e, z),
      this.dist(x, y, z + e) - this.dist(x, y, z - e),
    ]);
  }
}

// Superficie por «surface nets»: un vértice por celda que cruza la superficie.
export function mallar(esc, min, max, celda) {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / celda) + 1);
  const campo = new Float32Array(n[0] * n[1] * n[2]).fill(1);
  const id = (i, j, k) => i + n[0] * (j + n[1] * k);
  // Primero una rejilla gruesa: solo se afina cerca de la superficie.
  const B = 6;
  for (let k = 0; k < n[2]; k += B) for (let j = 0; j < n[1]; j += B) for (let i = 0; i < n[0]; i += B) {
    const c = esc.dist(min[0] + (i + B / 2) * celda, min[1] + (j + B / 2) * celda, min[2] + (k + B / 2) * celda);
    const lejos = Math.abs(c) > celda * B * 1.6;
    for (let kk = k; kk < Math.min(k + B, n[2]); kk += 1) for (let jj = j; jj < Math.min(j + B, n[1]); jj += 1) for (let ii = i; ii < Math.min(i + B, n[0]); ii += 1) {
      campo[id(ii, jj, kk)] = lejos ? c : esc.dist(min[0] + ii * celda, min[1] + jj * celda, min[2] + kk * celda);
    }
  }
  const vert = []; const idx = new Int32Array(campo.length).fill(-1);
  const esq = []; for (let c = 0; c < 8; c += 1) esq.push([c & 1, (c >> 1) & 1, c >> 2]);
  const ari = []; for (let a = 0; a < 8; a += 1) for (const b of [1, 2, 4]) if (!(a & b)) ari.push([a, a | b]);
  for (let k = 0; k < n[2] - 1; k += 1) for (let j = 0; j < n[1] - 1; j += 1) for (let i = 0; i < n[0] - 1; i += 1) {
    const f = esq.map((e) => campo[id(i + e[0], j + e[1], k + e[2])]);
    let s = 0; for (let c = 0; c < 8; c += 1) if (f[c] < 0) s += 1;
    if (!s || s === 8) continue;
    let p = [0, 0, 0]; let m = 0;
    for (const [a, b] of ari) {
      if ((f[a] < 0) === (f[b] < 0)) continue;
      const t = f[a] / (f[a] - f[b]);
      p = p.map((v, c) => v + esq[a][c] + t * (esq[b][c] - esq[a][c])); m += 1;
    }
    idx[id(i, j, k)] = vert.length;
    vert.push([min[0] + (i + p[0] / m) * celda, min[1] + (j + p[1] / m) * celda, min[2] + (k + p[2] / m) * celda]);
  }
  const tri = [];
  const cara = (a, b, c, d, inv) => { if (inv) tri.push([a, c, b], [a, d, c]); else tri.push([a, b, c], [a, c, d]); };
  for (let k = 1; k < n[2] - 1; k += 1) for (let j = 1; j < n[1] - 1; j += 1) for (let i = 1; i < n[0] - 1; i += 1) {
    const f = campo[id(i, j, k)] < 0;
    if (f !== campo[id(i + 1, j, k)] < 0) cara(idx[id(i, j - 1, k - 1)], idx[id(i, j, k - 1)], idx[id(i, j, k)], idx[id(i, j - 1, k)], !f);
    if (f !== campo[id(i, j + 1, k)] < 0) cara(idx[id(i - 1, j, k - 1)], idx[id(i - 1, j, k)], idx[id(i, j, k)], idx[id(i, j, k - 1)], !f);
    if (f !== campo[id(i, j, k + 1)] < 0) cara(idx[id(i - 1, j - 1, k)], idx[id(i, j - 1, k)], idx[id(i, j, k)], idx[id(i - 1, j, k)], !f);
  }
  return soloMayor({ vert, tri });
}

// Descarta motas sueltas: se queda con el trozo conexo más grande.
function soloMayor({ vert, tri }) {
  const padre = vert.map((_, i) => i);
  const raiz = (a) => { while (padre[a] !== a) { padre[a] = padre[padre[a]]; a = padre[a]; } return a; };
  for (const [a, b, c] of tri) { padre[raiz(a)] = raiz(b); padre[raiz(b)] = raiz(c); }
  const cuenta = new Map();
  for (const t of tri) { const r = raiz(t[0]); cuenta.set(r, (cuenta.get(r) || 0) + 1); }
  const mayor = [...cuenta].sort((a, b) => b[1] - a[1])[0][0];
  return { vert, tri: tri.filter((t) => raiz(t[0]) === mayor) };
}

// Reducción por error cuadrático: conserva cuernos, garras y perfiles.
export function reducir({ vert, tri }, objetivo, peso = () => 1) {
  const Q = vert.map(() => new Float64Array(10));
  const P = vert.map((v) => v.slice());
  const T = tri.map((t) => t.slice());
  const viva = new Uint8Array(T.length).fill(1);
  const caras = vert.map(() => new Set());
  const ver = new Uint32Array(P.length);
  T.forEach((t, i) => {
    t.forEach((v) => caras[v].add(i));
    const n = V.cross(V.sub(P[t[1]], P[t[0]]), V.sub(P[t[2]], P[t[0]]));
    const area = V.len(n); if (area < 1e-14) return;
    const u = V.mul(n, 1 / area); const d = -V.dot(u, P[t[0]]);
    const q = [u[0] * u[0], u[0] * u[1], u[0] * u[2], u[0] * d, u[1] * u[1], u[1] * u[2], u[1] * d, u[2] * u[2], u[2] * d, d * d];
    t.forEach((v) => { const w = area * peso(P[v]); for (let c = 0; c < 10; c += 1) Q[v][c] += q[c] * w; });
  });
  const err = (q, p) => q[0] * p[0] * p[0] + 2 * q[1] * p[0] * p[1] + 2 * q[2] * p[0] * p[2] + 2 * q[3] * p[0]
    + q[4] * p[1] * p[1] + 2 * q[5] * p[1] * p[2] + 2 * q[6] * p[1] + q[7] * p[2] * p[2] + 2 * q[8] * p[2] + q[9];
  const cola = [];
  const mete = (e) => { cola.push(e); let i = cola.length - 1; while (i) { const j = (i - 1) >> 1; if (cola[j].c <= cola[i].c) break; [cola[i], cola[j]] = [cola[j], cola[i]]; i = j; } };
  const saca = () => {
    const r = cola[0]; const u = cola.pop();
    if (cola.length) { cola[0] = u; let i = 0; for (;;) { let m = i; const a = 2 * i + 1; if (a < cola.length && cola[a].c < cola[m].c) m = a; if (a + 1 < cola.length && cola[a + 1].c < cola[m].c) m = a + 1; if (m === i) break; [cola[i], cola[m]] = [cola[m], cola[i]]; i = m; } }
    return r;
  };
  const arista = (a, b) => {
    const q = Q[a].map((v, i) => v + Q[b][i]);
    let p = null;
    const det = q[0] * (q[4] * q[7] - q[5] * q[5]) - q[1] * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * q[5] - q[4] * q[2]);
    const L = V.len(V.sub(P[a], P[b]));
    if (Math.abs(det) > 1e-16) {
      const [x, y, z] = [-q[3], -q[6], -q[8]];
      p = [
        (x * (q[4] * q[7] - q[5] * q[5]) - q[1] * (y * q[7] - q[5] * z) + q[2] * (y * q[5] - q[4] * z)) / det,
        (q[0] * (y * q[7] - z * q[5]) - x * (q[1] * q[7] - q[5] * q[2]) + q[2] * (q[1] * z - y * q[2])) / det,
        (q[0] * (q[4] * z - q[5] * y) - q[1] * (q[1] * z - y * q[2]) + x * (q[1] * q[5] - q[4] * q[2])) / det,
      ];
      if (V.len(V.sub(p, P[a])) > 2 * L || V.len(V.sub(p, P[b])) > 2 * L) p = null;
    }
    if (!p) p = [P[a], P[b], V.mul(V.add(P[a], P[b]), 0.5)].sort((m, n) => err(q, m) - err(q, n))[0].slice();
    // El término de longitud reparte las facetas y evita astillas.
    mete({ c: Math.max(err(q, p), 0) + L * L * L * L * 0.004, a, b, p, va: ver[a], vb: ver[b] });
  };
  const hechas = new Set();
  for (const t of T) for (let i = 0; i < 3; i += 1) { const [a, b] = [t[i], t[(i + 1) % 3]].sort((m, n) => m - n); const c = a * 4194304 + b; if (!hechas.has(c)) { hechas.add(c); arista(a, b); } }
  let vivas = T.length;
  while (vivas > objetivo && cola.length) {
    const e = saca(); const { a, b, p } = e;
    if (ver[a] !== e.va || ver[b] !== e.vb) continue;
    const comunes = [...caras[a]].filter((f) => caras[b].has(f));
    const vec = (v) => new Set([...caras[v]].flatMap((f) => T[f]));
    const va = vec(a); let comp = 0; for (const v of vec(b)) if (v !== a && v !== b && va.has(v)) comp += 1;
    if (comunes.length !== 2 || comp !== 2) continue;
    let mal = false;
    for (const v of [a, b]) for (const f of caras[v]) {
      if (comunes.includes(f)) continue;
      const o = T[f].map((w) => P[w]); const n = T[f].map((w) => (w === v ? p : P[w]));
      const n0 = V.norm(V.cross(V.sub(o[1], o[0]), V.sub(o[2], o[0]))); const n1 = V.norm(V.cross(V.sub(n[1], n[0]), V.sub(n[2], n[0])));
      if (V.dot(n0, n1) < 0.25) { mal = true; break; }
    }
    if (mal) continue;
    P[a] = p; for (let c = 0; c < 10; c += 1) Q[a][c] += Q[b][c];
    for (const f of comunes) { viva[f] = 0; vivas -= 1; T[f].forEach((v) => caras[v].delete(f)); }
    for (const f of caras[b]) { T[f] = T[f].map((v) => (v === b ? a : v)); caras[a].add(f); }
    caras[b].clear(); ver[a] += 1; ver[b] += 1;
    for (const v of vec(a)) if (v !== a) arista(Math.min(a, v), Math.max(a, v));
  }
  const nuevo = new Map(); const vs = []; const ts = [];
  T.forEach((t, i) => { if (viva[i]) ts.push(t.map((v) => { if (!nuevo.has(v)) { nuevo.set(v, vs.length); vs.push(P[v]); } return nuevo.get(v); })); });
  return { vert: vs, tri: ts };
}

// Oclusión ambiental aproximada recorriendo el campo por la normal.
export function oclusion(esc, p) {
  const n = esc.normal(...p); let o = 0; let w = 1;
  for (const h of [0.03, 0.07, 0.14, 0.24, 0.36]) {
    const q = V.add(p, V.mul(n, h));
    o += w * Math.max(0, h - Math.min(esc.dist(...q), q[1])) / h; w *= 0.72;
  }
  return Math.max(0, 1 - o / 2.4);
}

// Formato binario: u32 vértices, u32 triángulos, f32 origen[3], f32 escala;
// luego u16 índices[3t], i16 posiciones[3v], u8 atributos[4v].
export function empaquetar({ vert, tri }, atributos) {
  const mn = [0, 1, 2].map((c) => Math.min(...vert.map((v) => v[c]))); const mx = [0, 1, 2].map((c) => Math.max(...vert.map((v) => v[c])));
  const cen = mn.map((v, i) => (v + mx[i]) / 2); const esc = Math.max(...mx.map((v, i) => v - mn[i])) / 2;
  const buf = Buffer.alloc(24 + tri.length * 6 + vert.length * 10);
  buf.writeUInt32LE(vert.length, 0); buf.writeUInt32LE(tri.length, 4);
  cen.forEach((v, i) => buf.writeFloatLE(v, 8 + i * 4)); buf.writeFloatLE(esc, 20);
  let o = 24;
  for (const t of tri) for (const v of t) { buf.writeUInt16LE(v, o); o += 2; }
  for (const v of vert) for (let c = 0; c < 3; c += 1) { buf.writeInt16LE(Math.round(((v[c] - cen[c]) / esc) * 32767), o); o += 2; }
  for (const [i, v] of vert.entries()) for (const a of atributos(v, i)) { buf[o] = Math.max(0, Math.min(255, Math.round(a))); o += 1; }
  return buf;
}
