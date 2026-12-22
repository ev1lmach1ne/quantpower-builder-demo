// Genera assets/models/{toro,oso}.bin. Modelos propios, esculpidos por código.
// Uso: node deployment/portada-3d/generar_modelos.mjs [toro|oso] [celda]
// Los dos miran hacia +X, con el suelo en y = 0. Unidades: metros aproximados.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Escultura, mallar, reducir, oclusion, empaquetar } from "./malla.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SOLO = process.argv[2]; // «toro» u «oso»; sin nombre, los dos
const CELDA = Number(process.argv[3]) || 0.014;
const PIEL = 0; const ASTA = 1; const OJO = 2; const HOCICO = 3;
const paso = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Marco local: `l` avanza hacia el hocico, `u` hacia la frente, `z` lateral.
const marco = (o, grados) => {
  const g = (grados * Math.PI) / 180; const [c, s] = [Math.cos(g), Math.sin(g)];
  return (l, u, z = 0) => [o[0] + l * c - u * s, o[1] + l * s + u * c, o[2] + z];
};
const r = (p, radio) => [...p, radio];

function toro() {
  const e = new Escultura();
  // Tronco
  e.bulto([0.14, 1.04, 0], [0.72, 0.46, 0.37], { giro: [0, 0, 5] })
    .bulto([-0.38, 1.05, 0], [0.50, 0.33, 0.29])
    .bulto([-0.80, 1.13, 0], [0.36, 0.35, 0.29], { k: 0.14 })
    .bulto([0.50, 1.46, 0], [0.46, 0.33, 0.20], { k: 0.18, giro: [0, 0, -14] })
    .bulto([0.64, 0.76, 0], [0.32, 0.26, 0.24], { k: 0.14 });
  // Cuello y papada
  e.tubo([[0.68, 1.30, 0, 0.38], [1.00, 1.24, 0, 0.33], [1.22, 1.14, 0, 0.25]], { k: 0.16, kk: 0.12 })
    .bulto([0.96, 0.88, 0], [0.25, 0.26, 0.095], { k: 0.12, giro: [0, 0, -30] });
  // Músculos: trapecio, paletilla, tríceps, pecho, costado, muslo
  e.bulto([0.74, 1.36, 0.17], [0.34, 0.15, 0.15], { par: true, k: 0.05, giro: [0, 0, -22] })
    .bulto([0.44, 1.20, 0.23], [0.17, 0.37, 0.165], { par: true, k: 0.035, giro: [0, 0, -18] })
    .bulto([0.66, 0.98, 0.26], [0.16, 0.27, 0.155], { par: true, k: 0.035, giro: [0, 0, 24] })
    .bulto([0.38, 0.86, 0.26], [0.13, 0.23, 0.125], { par: true, k: 0.035, giro: [0, 0, 30] })
    .bulto([0.80, 0.78, 0.15], [0.17, 0.19, 0.13], { par: true, k: 0.04 })
    .bulto([-0.80, 1.05, 0.205], [0.24, 0.36, 0.165], { par: true, k: 0.04, giro: [0, 0, -12] })
    .bulto([-0.52, 0.98, 0.215], [0.125, 0.29, 0.115], { par: true, k: 0.035, giro: [0, 0, 30] })
    .bulto([-0.98, 0.96, 0.19], [0.12, 0.27, 0.12], { par: true, k: 0.035, giro: [0, 0, -14] });
  // Patas delanteras: una firme, la otra escarba
  e.tubo([[0.54, 0.82, 0.26, 0.165], [0.60, 0.50, 0.26, 0.098], [0.61, 0.42, 0.26, 0.098], [0.59, 0.19, 0.26, 0.060], [0.62, 0.12, 0.26, 0.074]], { k: 0.06, kk: 0.03 })
    .tubo([[0.66, 0.84, -0.24, 0.165], [1.05, 0.80, -0.25, 0.104], [1.12, 0.77, -0.25, 0.098], [1.08, 0.50, -0.25, 0.060], [1.02, 0.43, -0.25, 0.073]], { k: 0.06, kk: 0.03 });
  e.tubo([[0.64, 0.09, 0.26, 0.084], [0.67, 0.03, 0.26, 0.102]], { k: 0.012, mat: ASTA })
    .tubo([[0.98, 0.38, -0.25, 0.082], [0.92, 0.33, -0.25, 0.094]], { k: 0.012, mat: ASTA });
  // Patas traseras, en empuje
  const trasera = (dx, z) => {
    e.tubo([[-0.76 + dx * 0.3, 0.92, z, 0.21], [-0.62 + dx * 0.7, 0.68, z, 0.140], [-0.94 + dx, 0.45, z, 0.078], [-0.97 + dx, 0.40, z, 0.084], [-0.89 + dx, 0.18, z, 0.058], [-0.86 + dx, 0.12, z, 0.072]], { k: 0.07, kk: 0.035 })
      .tubo([[-0.84 + dx, 0.09, z, 0.082], [-0.81 + dx, 0.03, z, 0.100]], { k: 0.012, mat: ASTA });
  };
  trasera(0.12, 0.22); trasera(-0.24, -0.22);
  // Cola en látigo hacia atrás con mechón
  e.curva([[-1.06, 1.36, 0, 0.062], [-1.26, 1.50, 0.02, 0.044], [-1.42, 1.40, 0.06, 0.036], [-1.46, 1.16, 0.08, 0.032], [-1.56, 1.00, 0.09, 0.040]], 14, { k: 0.05, kk: 0.02 });
  for (const [x, y, g, l] of [[-1.62, 0.91, 58, 0.16], [-1.66, 0.89, 44, 0.15]]) e.bulto([x, y, 0.10], [l, 0.055, 0.058], { k: 0.03, giro: [0, 0, g] });
  // Cabeza
  const E = 1.17; const base = marco([1.28, 1.17, 0], -50);
  const h = (l, u, z = 0) => { const p = base(l * E, u * E, z * E); return p; };
  const t = (...v) => v.map((x) => x * E);
  e.bulto(h(0.10, 0.0), t(0.21, 0.165, 0.160), { k: 0.09, giro: [0, 0, -50] })
    .bulto(h(0.03, 0.06), t(0.13, 0.11, 0.195), { k: 0.05, giro: [0, 0, -50] })
    .tubo([r(h(0.18, -0.01), 0.140 * E), r(h(0.50, -0.03), 0.095 * E)], { k: 0.04 })
    .tubo([r(h(0.14, 0.085), 0.075 * E), r(h(0.48, 0.028), 0.052 * E)], { k: 0.03 })
    .bulto(h(0.20, -0.11, 0.078), t(0.17, 0.090, 0.066), { par: true, k: 0.03, giro: [0, 0, -42] })
    .bulto(h(0.555, -0.025), t(0.075, 0.092, 0.122), { k: 0.025, giro: [0, 0, -50], mat: HOCICO })
    .bulto(h(0.49, -0.130), t(0.095, 0.040, 0.075), { k: 0.012, giro: [0, 0, -50] })
    .bulto(h(0.165, 0.105, 0.120), t(0.090, 0.040, 0.050), { par: true, k: 0.02, giro: [0, 0, -62] })
    .bulto(h(0.622, 0.012, 0.066), t(0.044, 0.030, 0.030), { par: true, k: 0.015, giro: [0, 0, -20], resta: true })
    .tubo([r(h(0.36, -0.095, 0.112), 0.012), r(h(0.61, -0.088, 0.112), 0.015)], { par: true, k: 0.012, resta: true });
  const ojos = [e.apoyo(h(0.225, 0.050, 0.30), 0.004), 0.034];
  // Testuz con rizo
  for (const [l, u, z] of [[-0.05, 0.15, 0], [0.01, 0.16, 0.06], [0.01, 0.16, -0.06], [0.07, 0.165, 0.02], [0.13, 0.15, -0.02]]) e.bulto(h(l, u, z), t(0.055, 0.045, 0.05), { k: 0.015 });
  // Orejas y astas en media luna
  e.bulto(h(-0.02, -0.03, 0.29), t(0.055, 0.026, 0.13), { par: true, k: 0.025, giro: [18, 14, -40] });
  e.curva([[1.28, 1.31, 0.13, 0.095], [1.26, 1.35, 0.34, 0.088], [1.36, 1.38, 0.53, 0.070], [1.58, 1.49, 0.60, 0.046], [1.72, 1.72, 0.54, 0.012]], 16, { par: true, k: 0.015, kk: 0.012, mat: ASTA });
  return { e, ojos, caja: [[-1.95, -0.05, -0.72], [2.0, 1.95, 0.72]], cabeza: (p) => paso(0.74, 1.24, p[0]) * paso(0.84, 1.06, p[1] + Math.max(0, p[0] - 1.18) * 1.4), extra: (p) => paso(-1.10, -1.65, p[0]) };
}

function oso() {
  const e = new Escultura();
  // Tronco a cuatro patas: grupa redonda, vientre bajo y cruz alta
  e.bulto([-0.72, 1.00, 0], [0.45, 0.45, 0.40], { giro: [0, 0, 8] })
    .bulto([-0.16, 0.96, 0], [0.70, 0.47, 0.43], { k: 0.2, giro: [0, 0, 5] })
    .bulto([0.42, 1.04, 0], [0.46, 0.50, 0.41], { k: 0.2, giro: [0, 0, 10] })
    .bulto([0.36, 1.44, 0], [0.38, 0.27, 0.23], { k: 0.2, giro: [0, 0, -8] })
    .bulto([0.66, 0.92, 0.12], [0.22, 0.27, 0.17], { par: true, k: 0.08 });
  // Hombros y muslos marcados
  e.bulto([0.38, 1.12, 0.27], [0.23, 0.37, 0.18], { par: true, k: 0.06, giro: [0, 0, -14] })
    .bulto([-0.72, 0.92, 0.25], [0.31, 0.40, 0.20], { par: true, k: 0.06, giro: [0, 0, -10] });
  // Cuello grueso, cabeza alta y rugiendo
  e.tubo([[0.58, 1.26, 0, 0.36], [0.90, 1.38, 0, 0.30], [1.06, 1.42, 0, 0.25]], { k: 0.16, kk: 0.10 });
  const E = 1.14; const base = marco([1.17, 1.45, 0], 4);
  const h = (l, u, z = 0) => base(l * E, u * E, z * E); const t = (...v) => v.map((x) => x * E);
  e.bulto(h(0, 0.02), t(0.235, 0.205, 0.220), { k: 0.09 })
    .bulto(h(0.06, -0.05, 0.13), t(0.14, 0.12, 0.09), { par: true, k: 0.06 })
    .tubo([r(h(0.14, 0.015), 0.125 * E), r(h(0.40, 0.005), 0.082 * E)], { k: 0.05 })
    .bulto(h(0.435, 0.045), t(0.052, 0.042, 0.058), { k: 0.012, mat: HOCICO })
    .tubo([r(h(0.06, -0.13), 0.100 * E), r(h(0.24, -0.225), 0.072 * E), r(h(0.33, -0.262), 0.056 * E)], { k: 0.05 })
    .bulto(h(0.27, -0.115), t(0.17, 0.045, 0.062), { k: 0.02, giro: [0, 0, -18], resta: true })
    .bulto(h(0.125, 0.125, 0.095), t(0.085, 0.040, 0.052), { par: true, k: 0.03, giro: [0, 0, -18] })
    .bulto(h(-0.07, 0.205, 0.155), t(0.045, 0.080, 0.072), { par: true, k: 0.025, giro: [24, 0, 8] })
    .bulto(h(-0.022, 0.215, 0.165), t(0.030, 0.048, 0.042), { par: true, k: 0.012, giro: [24, 0, 8], resta: true });
  const ojos = [e.apoyo(h(0.175, 0.068, 0.30), 0.010), 0.027];
  for (const s of [1, -1]) {
    e.tubo([r(h(0.385, -0.05, 0.045 * s), 0.021), r(h(0.392, -0.130, 0.045 * s), 0.005)], { k: 0.006, mat: ASTA })
      .tubo([r(h(0.325, -0.225, 0.036 * s), 0.018), r(h(0.335, -0.150, 0.036 * s), 0.005)], { k: 0.006, mat: ASTA });
  }
  // Garras: cinco dedos con uña curva en la dirección `d`
  const garras = ([x, y, z], d, largo) => {
    for (let i = -2; i <= 2; i += 1) {
      const zz = z + i * 0.054; const atras = Math.abs(i) * 0.014;
      const p = (q, cae) => [x + d[0] * q - atras, y + d[1] * q - cae, zz + i * 0.004];
      e.tubo([[...p(0, 0), 0.044], [...p(0.06, 0.004), 0.038]], { k: 0.02 })
        .tubo([[...p(0.08, 0.004), 0.027], [...p(0.08 + largo * 0.6, 0.02), 0.019], [...p(0.08 + largo, 0.02 + largo * 0.45), 0.005]], { k: 0.006, kk: 0.006, mat: ASTA });
    }
  };
  // Mano firme (lado lejano) y zarpa adelantada (lado de la cámara)
  e.tubo([[0.38, 0.92, 0.27, 0.235], [0.32, 0.56, 0.29, 0.165], [0.42, 0.22, 0.29, 0.125]], { k: 0.10, kk: 0.07 })
    .bulto([0.52, 0.095, 0.29], [0.19, 0.100, 0.145], { k: 0.06 });
  garras([0.62, 0.075, 0.29], [1, -0.05], 0.10);
  e.tubo([[0.46, 0.98, -0.27, 0.235], [0.82, 0.74, -0.35, 0.172], [1.12, 0.96, -0.33, 0.135]], { k: 0.10, kk: 0.07 })
    .bulto([1.19, 1.02, -0.33], [0.150, 0.128, 0.155], { k: 0.05, giro: [0, 0, 32] });
  garras([1.27, 1.08, -0.33], [0.90, 0.42], 0.14);
  // Patas traseras plantígradas, una retrasada para empujar
  const trasera = (dx, z) => {
    e.tubo([[-0.72 + dx * 0.2, 0.82, z, 0.30], [-0.52 + dx * 0.6, 0.50, z * 1.08, 0.205], [-0.80 + dx, 0.24, z * 1.1, 0.125]], { k: 0.10, kk: 0.07 })
      .bulto([-0.66 + dx, 0.090, z * 1.1], [0.24, 0.095, 0.140], { k: 0.06 });
    garras([-0.50 + dx, 0.070, z * 1.1], [1, -0.05], 0.09);
  };
  trasera(0.10, 0.26); trasera(-0.24, -0.27);
  e.bulto([-1.17, 1.06, 0], [0.10, 0.09, 0.08], { k: 0.06 });
  // Pelaje: mechones tallados a lo largo del cuerpo, que caen hacia el vientre
  e.relieve = (x, y, z, d) => {
    if (Math.abs(d) > 0.06) return 0;
    const cuerpo = (1 - paso(0.78, 0.98, x)) * paso(0.34, 0.56, y);
    const a = Math.atan2(z, y - 0.80) * 8;
    const s = Math.sin(x * 23 + a * 1.7 + Math.sin(a * 1.9) * 1.2) * Math.sin(a * 1.9 - x * 6 + Math.sin(x * 9) * 0.9);
    return s * 0.010 * cuerpo * paso(0.16, 0.36, Math.hypot(z, y - 0.80));
  };
  return { e, ojos, caja: [[-1.45, -0.05, -0.80], [1.95, 1.98, 0.80]], cabeza: (p) => paso(0.86, 1.12, p[0]) * paso(1.02, 1.18, p[1]), extra: (p) => paso(0.62, 1.10, p[0]) * (1 - paso(1.12, 1.24, p[1])) * paso(0.02, 0.14, -p[2]) };
}

function esfera(m, c, radio) {
  const f = (1 + Math.sqrt(5)) / 2; const base = m.vert.length;
  const v = [[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]];
  const t = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const k = radio / Math.hypot(1, f);
  m.vert.push(...v.map((p) => p.map((q, i) => c[i] + q * k))); m.tri.push(...t.map((q) => q.map((i) => i + base)));
}

for (const [nombre, hacer, caras] of [["toro", toro, 7000], ["oso", oso, 8600]]) {
  if (SOLO && SOLO !== nombre) continue;
  const t0 = Date.now();
  const { e, ojos, caja, cabeza, extra } = hacer();
  const fina = mallar(e, caja[0], caja[1], CELDA);
  // Más facetas en la cabeza y las garras, donde se lee el carácter.
  const m = reducir(fina, caras, (p) => 1 + 5 * cabeza(p) + 2 * extra(p));
  // Los ojos son dos esferas facetadas aparte, para que brillen con borde limpio.
  const primero = m.vert.length;
  for (const s of [1, -1]) esfera(m, [ojos[0][0], ojos[0][1], ojos[0][2] * s], ojos[1]);
  const datos = empaquetar(m, (p, i) => [(i >= primero ? OJO : e.material(...p)) * 64, cabeza(p) * 255, oclusion(e, p) * 255, extra(p) * 255]);
  fs.mkdirSync(path.join(RAIZ, "assets/models"), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, `assets/models/${nombre}.bin`), datos);
  console.log(nombre, "fina", fina.tri.length, "final", m.tri.length, "vért.", m.vert.length, "bytes", datos.length, `${Date.now() - t0} ms`);
}
