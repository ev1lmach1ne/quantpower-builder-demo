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
  e.bulto(e.apoyo(h(0.225, 0.050, 0.30), 0.010), t(0.040, 0.026, 0.026), { par: true, k: 0.004, giro: [0, 0, -44], mat: OJO });
  // Testuz con rizo
  for (const [l, u, z] of [[-0.05, 0.15, 0], [0.01, 0.16, 0.06], [0.01, 0.16, -0.06], [0.07, 0.165, 0.02], [0.13, 0.15, -0.02]]) e.bulto(h(l, u, z), t(0.055, 0.045, 0.05), { k: 0.015 });
  // Orejas y astas en media luna
  e.bulto(h(-0.02, -0.03, 0.29), t(0.055, 0.026, 0.13), { par: true, k: 0.025, giro: [18, 14, -40] });
  e.curva([[1.28, 1.31, 0.13, 0.095], [1.26, 1.35, 0.34, 0.088], [1.36, 1.38, 0.53, 0.070], [1.58, 1.49, 0.60, 0.046], [1.72, 1.72, 0.54, 0.012]], 16, { par: true, k: 0.015, kk: 0.012, mat: ASTA });
  return { e, caja: [[-1.95, -0.05, -0.72], [2.0, 1.95, 0.72]], cabeza: (p) => paso(0.74, 1.24, p[0]) * paso(0.84, 1.06, p[1] + Math.max(0, p[0] - 1.18) * 1.4), extra: (p) => paso(-1.10, -1.65, p[0]) };
}

function oso() {
  const e = new Escultura();
  // Tronco erguido, inclinado hacia delante
  e.bulto([-0.14, 0.78, 0], [0.40, 0.42, 0.40], { giro: [0, 0, -6] })
    .bulto([-0.02, 1.12, 0], [0.43, 0.50, 0.42], { k: 0.2, giro: [0, 0, -8] })
    .bulto([0.10, 1.52, 0], [0.38, 0.40, 0.42], { k: 0.2, giro: [0, 0, -14] })
    .bulto([-0.10, 1.78, 0], [0.29, 0.27, 0.32], { k: 0.2, giro: [0, 0, -35] })
    .bulto([0.24, 1.50, 0.15], [0.20, 0.23, 0.20], { par: true, k: 0.07 });
  // Cuello y cabeza rugiendo
  e.tubo([[0.10, 1.80, 0, 0.30], [0.32, 2.02, 0, 0.235]], { k: 0.14 });
  const h = marco([0.42, 2.12, 0], 4);
  e.bulto(h(0, 0.02), [0.235, 0.205, 0.220], { k: 0.09 })
    .bulto(h(0.06, -0.05, 0.13), [0.14, 0.12, 0.09], { par: true, k: 0.06 })
    .tubo([r(h(0.14, 0.015), 0.125), r(h(0.40, 0.005), 0.082)], { k: 0.05 })
    .bulto(h(0.435, 0.045), [0.052, 0.042, 0.058], { k: 0.012, mat: HOCICO })
    .tubo([r(h(0.06, -0.13), 0.100), r(h(0.24, -0.225), 0.072), r(h(0.33, -0.262), 0.056)], { k: 0.05 })
    .bulto(h(0.27, -0.115), [0.17, 0.045, 0.062], { k: 0.02, giro: [0, 0, -18], resta: true })
    .bulto(h(0.125, 0.125, 0.095), [0.085, 0.040, 0.052], { par: true, k: 0.03, giro: [0, 0, -18] })
    .bulto(h(-0.07, 0.205, 0.155), [0.045, 0.080, 0.072], { par: true, k: 0.025, giro: [24, 0, 8] })
    .bulto(h(-0.022, 0.215, 0.165), [0.030, 0.048, 0.042], { par: true, k: 0.012, giro: [24, 0, 8], resta: true });
  e.bulto(e.apoyo(h(0.175, 0.068, 0.30), 0.008), [0.032, 0.025, 0.024], { par: true, k: 0.004, giro: [0, 0, -14], mat: OJO });
  // Colmillos
  for (const s of [1, -1]) {
    e.tubo([r(h(0.385, -0.05, 0.045 * s), 0.018), r(h(0.392, -0.125, 0.045 * s), 0.005)], { k: 0.006, mat: ASTA })
      .tubo([r(h(0.325, -0.225, 0.036 * s), 0.016), r(h(0.335, -0.155, 0.036 * s), 0.005)], { k: 0.006, mat: ASTA });
  }
  // Brazos: uno en alto para el zarpazo, el otro adelantado
  const brazo = (hombro, codo, palma, dedos, s) => {
    e.bulto(hombro, [0.20, 0.23, 0.17], { k: 0.10 })
      .tubo([[...hombro, 0.195], [...codo, 0.158], [...palma, 0.118]], { k: 0.09, kk: 0.06 })
      .bulto(palma, [0.145, 0.130, 0.150], { k: 0.05 });
    for (let i = -2; i <= 2; i += 1) {
      const b = [palma[0] + dedos[0] * 0.10, palma[1] + dedos[1] * 0.10 - Math.abs(i) * 0.008, palma[2] + i * 0.056 + dedos[2] * 0.1];
      const c = [b[0] + dedos[0] * 0.055, b[1] + dedos[1] * 0.055, b[2] + i * 0.006];
      e.tubo([[...b, 0.042], [...c, 0.038]], { k: 0.02 })
        .tubo([[...c, 0.029], [c[0] + dedos[0] * 0.075 + 0.02, c[1] + dedos[1] * 0.075 - 0.035, c[2] + i * 0.007, 0.021], [c[0] + dedos[0] * 0.11 + 0.05, c[1] + dedos[1] * 0.10 - 0.125, c[2] + i * 0.008, 0.005]], { k: 0.006, kk: 0.006, mat: ASTA });
    }
  };
  brazo([0.08, 1.74, 0.38], [0.42, 1.92, 0.70], [0.80, 2.34, 0.66], [0.80, 0.60, 0], 1);
  brazo([0.10, 1.66, -0.38], [0.38, 1.30, -0.56], [0.86, 1.42, -0.44], [0.92, 0.38, 0], -1);
  // Patas y pies plantígrados
  const pierna = (dx, z) => {
    e.tubo([[-0.10 + dx * 0.3, 0.70, z * 0.85, 0.29], [0.12 + dx, 0.44, z * 1.1, 0.215], [-0.04 + dx, 0.16, z * 1.12, 0.145]], { k: 0.12, kk: 0.10 })
      .bulto([0.12 + dx, 0.085, z * 1.14], [0.25, 0.092, 0.135], { k: 0.07 });
    for (let i = -2; i <= 2; i += 1) {
      const x = 0.33 + dx - Math.abs(i) * 0.018; const zz = z * 1.14 + i * 0.048;
      e.bulto([x, 0.062, zz], [0.05, 0.045, 0.030], { k: 0.015 })
        .tubo([[x + 0.03, 0.07, zz, 0.020], [x + 0.10, 0.05, zz, 0.013], [x + 0.14, 0.015, zz, 0.005]], { k: 0.005, kk: 0.005, mat: ASTA });
    }
  };
  pierna(0.10, 0.27); pierna(-0.12, -0.27);
  e.bulto([-0.55, 0.78, 0], [0.09, 0.08, 0.08], { k: 0.06 });
  // Pelaje: mechones tallados que caen por el cuerpo
  e.relieve = (x, y, z, d) => {
    if (Math.abs(d) > 0.06) return 0;
    const cuerpo = 1 - paso(0.50, 0.62, x) ; const alto = paso(0.16, 0.30, y);
    const a = Math.atan2(z, x - 0.05) * 9;
    const s = Math.sin(a + Math.sin(y * 7 + a * 0.5) * 1.1) * Math.sin(y * 15 + Math.sin(a * 1.7) * 1.9);
    const eje = paso(0.12, 0.30, Math.hypot(x + 0.05, z)); // sin remolino en lo alto
    return s * 0.015 * cuerpo * alto * eje;
  };
  return { e, caja: [[-0.72, -0.05, -0.98], [1.35, 2.70, 0.98]], cabeza: (p) => paso(1.82, 2.08, p[1] + p[0] * 0.25) * (1 - paso(0.30, 0.40, Math.abs(p[2]))), extra: (p) => paso(0.28, 0.75, p[0]) * paso(0.26, 0.40, Math.abs(p[2])) * paso(1.1, 1.3, p[1]) };
}

for (const [nombre, hacer, caras] of [["toro", toro, 7000], ["oso", oso, 8600]]) {
  if (SOLO && SOLO !== nombre) continue;
  const t0 = Date.now();
  const { e, caja, cabeza, extra } = hacer();
  const fina = mallar(e, caja[0], caja[1], CELDA);
  // Más facetas en la cabeza y las garras, donde se lee el carácter.
  const m = reducir(fina, caras, (p) => 1 + 5 * cabeza(p) + 2 * extra(p) + (e.material(...p) === OJO ? 400 : 0));
  const datos = empaquetar(m, (p) => [e.material(...p) * 64, cabeza(p) * 255, oclusion(e, p) * 255, extra(p) * 255]);
  fs.mkdirSync(path.join(RAIZ, "assets/models"), { recursive: true });
  fs.writeFileSync(path.join(RAIZ, `assets/models/${nombre}.bin`), datos);
  console.log(nombre, "fina", fina.tri.length, "final", m.tri.length, "vért.", m.vert.length, "bytes", datos.length, `${Date.now() - t0} ms`);
}
