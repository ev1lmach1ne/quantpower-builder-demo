// Escena 3D de la portada: toro y oso de bronce frente a frente y, a sus pies,
// un tablero de bloques que dibuja cada función de la v0.8.3.
// Se carga en diferido desde portada.js; sin ella la portada muestra la imagen fija.
import {
  ACESFilmicToneMapping, AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight,
  DoubleSide, DynamicDrawUsage, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, MathUtils, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Points,
  PointsMaterial, PointLight, Scene, ShaderMaterial, ShadowMaterial, Vector2, Vector3, WebGLRenderer,
} from "./vendor/three/three.module.min.js";

const CIAN = "#4fc3f7"; const VERDE = "#2ecc71"; const ROJO = "#e74c3c"; const AMBAR = "#f1c40f";
const PIEZAS = 98;

/* ---------- Tablero: una forma por función. Todo con datos de ejemplo simulados ---------- */

// Solapamiento en el tiempo entre los siete sistemas de ejemplo (la misma
// matriz simulada que muestra la captura de «Cartera de sistemas»), de A a G.
const SOLAPE = [
  [100, 89, 38, 42, 38, 40, 43], [89, 100, 39, 42, 39, 40, 42], [38, 39, 100, 40, 39, 39, 41],
  [42, 42, 40, 100, 45, 43, 43], [38, 39, 39, 45, 100, 46, 41], [40, 40, 39, 43, 46, 100, 39],
  [43, 42, 41, 43, 41, 39, 100],
];
// Volatilidad anual de cada sistema de ejemplo con los pesos aplicados (A a G).
const VOLATILIDAD = [3.3, 3.4, 4.0, 4.6, 4.7, 4.6, 4.6];
const SISTEMAS = ["#26a69a", AMBAR, "#ab7df6", "#ef6a5a", VERDE, "#ffa63d", CIAN];

// Azar con semilla: la escena sale igual en cada visita.
function azar(semilla) {
  let s = semilla;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
const mezcla = (a, b, t) => new Color(a).lerp(new Color(b), t);
const vacia = () => ({ p: [0, 0, 0], s: [0.001, 0.001, 0.001], c: new Color(CIAN), b: 0 });

function formas() {
  const lista = [];
  // `giro` inclina el tablero hacia quien mira, según lo que haya que leer.
  const nueva = (giro, hacer) => { const f = Array.from({ length: PIEZAS }, vacia); hacer(f); f.giro = giro; lista.push(f); };
  const pon = (f, i, x, alto, z, ancho, fondo, color, brillo, base = 0) => {
    f[i] = { p: [x, base + alto / 2, z], s: [ancho, Math.max(alto, 0.006), fondo], c: new Color(color), b: brillo };
  };

  // 1. Matriz de solapamiento
  nueva(0.72, (f) => {
    for (let i = 0; i < 49; i += 1) {
      const [a, b] = [i % 7, Math.floor(i / 7)]; const v = SOLAPE[b][a] / 100;
      const pareja = v > 0.8 && v < 1;
      const color = pareja ? AMBAR : mezcla("#123a63", CIAN, v < 1 ? (v - 0.35) * 2.2 : 1);
      pon(f, i, (a - 3) * 0.40, 0.03 + v ** 2 * 0.20, (b - 3) * 0.185, 0.36, 0.158, color, pareja ? 0.9 : v < 1 ? 0.16 : 0.42);
    }
  });
  // 2. Pesos: una columna por sistema
  nueva(0.1, (f) => {
    VOLATILIDAD.forEach((v, i) => {
      for (let n = 0; n < 7; n += 1) pon(f, i * 7 + n, (i - 3) * 0.42, (v / 7) * 0.150, 0, 0.29, 0.42, SISTEMAS[i], 0.42, n * (v / 7) * 0.166);
    });
  });
  // 3. Prop firms: recorridos simulados entre el objetivo y el límite de pérdida
  nueva(0.05, (f) => {
    const r = azar(4211);
    for (let c = 0; c < 6; c += 1) {
      let y = 0.38; let fin = false; const deriva = [0.030, -0.024, 0.045, 0.012, -0.034, 0.036][c]; const tramo = [];
      for (let n = 0; n < 16; n += 1) {
        if (!fin) y += (r() - 0.5) * 0.13 + deriva;
        if (y > 0.80) { y = 0.80; fin = true; } if (y < 0.05) { y = 0.05; fin = true; }
        tramo.push(y);
      }
      const color = y >= 0.80 ? VERDE : y <= 0.05 ? ROJO : CIAN;
      tramo.forEach((h, n) => pon(f, c * 16 + n, (n - 7.5) * 0.185, 0.035, (c - 2.5) * 0.07, 0.17, 0.06, color, 0.5, h));
    }
    pon(f, 96, 0, 0.014, 0.2, 3.1, 0.014, VERDE, 1.4, 0.85);
    pon(f, 97, 0, 0.014, 0.2, 3.1, 0.014, ROJO, 1.4, 0.02);
  });
  // 4. Exportación: el motor (detrás) y la plataforma (delante), vela a vela
  nueva(0.06, (f) => {
    const r = azar(977); let y = 0.18;
    for (let n = 0; n < 16; n += 1) {
      const d = (r() - 0.40) * 0.26; const [lo, hi] = [Math.min(y, y + d), Math.max(y, y + d)];
      const m1 = r() * 0.07; const m2 = r() * 0.07;
      for (const fila of [0, 1]) {
        const color = fila ? (d >= 0 ? VERDE : ROJO) : (d >= 0 ? CIAN : "#2b6f9c"); const z = fila ? 0.48 : -0.46;
        pon(f, n * 4 + fila * 2, (n - 7.5) * 0.19, hi - lo + 0.012, z, 0.125, 0.13, color, 0.45, lo);
        pon(f, n * 4 + fila * 2 + 1, (n - 7.5) * 0.19, hi - lo + m1 + m2, z, 0.02, 0.02, color, 0.45, lo - m1);
      }
      y = Math.max(0.08, Math.min(0.72, y + d));
    }
  });
  // 5. Analizador: relieve de un estudio de patrones
  nueva(0.52, (f) => {
    for (let i = 0; i < 98; i += 1) {
      const [a, b] = [i % 14, Math.floor(i / 14)]; const [x, z] = [(a - 6.5) / 6.5, (b - 3) / 3];
      const v = Math.exp(-((x + 0.35) ** 2 * 5 + (z - 0.1) ** 2 * 2.2)) + 0.62 * Math.exp(-((x - 0.55) ** 2 * 9 + (z + 0.3) ** 2 * 3)) + 0.05;
      pon(f, i, x * 1.3, 0.03 + v * 0.55, z * 0.58, 0.165, 0.155, v > 0.55 ? mezcla(CIAN, "#e6f7ff", (v - 0.55) * 1.2) : mezcla("#1b2f6b", CIAN, v * 1.6), 0.15 + v * 0.4);
    }
  });
  return lista;
}

/* ---------- Modelos ---------- */

async function cargarModelo(url, tonos) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No se pudo leer ${url}`);
  const b = await r.arrayBuffer(); const d = new DataView(b);
  const nv = d.getUint32(0, true); const nt = d.getUint32(4, true);
  const centro = [8, 12, 16].map((o) => d.getFloat32(o, true)); const escala = d.getFloat32(20, true);
  const pos = new Int16Array(b, 24 + nt * 6, nv * 3); const dato = new Uint8Array(b, 24 + nt * 6 + nv * 6, nv * 4);
  const color = new Float32Array(nv * 3); const paleta = tonos.map((t) => new Color(t));
  for (let i = 0; i < nv; i += 1) {
    const mat = Math.min(3, Math.round(dato[i * 4] / 64)); const luz = 0.12 + 0.88 * (dato[i * 4 + 2] / 255) ** 1.5;
    paleta[mat].toArray(color, i * 3);
    for (let c = 0; c < 3; c += 1) color[i * 3 + c] *= luz;
  }
  const g = new BufferGeometry();
  g.setIndex(new BufferAttribute(new Uint16Array(b, 24, nt * 3), 1));
  g.setAttribute("position", new BufferAttribute(pos, 3, true));
  g.setAttribute("color", new BufferAttribute(color, 3));
  g.setAttribute("dato", new BufferAttribute(dato, 4, true));
  g.computeBoundingSphere(); g.boundingSphere.radius *= 1.2;
  return { g, centro, escala };
}

// Vida del animal en la tarjeta gráfica: respira, gira la cabeza y mueve cola o brazos.
const DEFORMA = `
  float pesoCabeza = dato.y, pesoExtra = dato.w;
  vec3 q = transformed;
  float resp = sin(uT * 1.5 + uFase) * exp(-dot(q - uPecho, q - uPecho) * 5.0);
  q += (q - uPecho) * vec3(0.012, 0.030, 0.045) * resp;
  float balanceo = smoothstep(-0.55, 0.35, q.y);
  q.x += sin(uT * 0.7 + uFase) * 0.007 * balanceo;
  vec3 h = q - uCuello;
  float gy = uGiro.x * pesoCabeza, gz = uGiro.y * pesoCabeza + sin(uT * 1.5 + uFase) * 0.018 * pesoCabeza;
  h.xy = mat2(cos(gz), sin(gz), -sin(gz), cos(gz)) * h.xy;
  h.xz = mat2(cos(gy), -sin(gy), sin(gy), cos(gy)) * h.xz;
  q = uCuello + h;
  q += uExtra * pesoExtra * sin(uT * uRitmo + pesoExtra * 1.6);
  transformed = q;`;

function vestir(material, uniformes, espejo) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec4 dato; varying float vOjo; varying float vY;
        uniform float uT, uFase, uRitmo; uniform vec2 uGiro; uniform vec3 uPecho, uCuello, uExtra;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        ${DEFORMA}
        float m = dato.x * 255.0 / 64.0; vOjo = 1.0 - min(abs(m - 2.0), 1.0);
        vY = (modelMatrix * vec4(transformed, 1.0)).y;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vOjo; varying float vY; uniform vec3 uOjo;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uOjo * smoothstep(0.70, 0.98, vOjo);")
      .replace("#include <opaque_fragment>", espejo ? "diffuseColor.a = 0.34 * smoothstep(-1.05, 0.0, vY);\n#include <opaque_fragment>" : "#include <opaque_fragment>");
  };
  material.customProgramCacheKey = () => (espejo ? "espejo" : "animal");
  return material;
}

function animal(modelo, { bronce, ojo, pecho, cuello, extra, ritmo, fase }) {
  const local = (p) => new Vector3(...p.map((v, i) => (v - modelo.centro[i]) / modelo.escala));
  const uniformes = {
    uT: { value: 0 }, uFase: { value: fase }, uRitmo: { value: ritmo }, uGiro: { value: new Vector2() },
    uPecho: { value: local(pecho) }, uCuello: { value: local(cuello) },
    uExtra: { value: new Vector3(...extra) }, uOjo: { value: new Color(ojo).multiplyScalar(0.9) },
  };
  const grupo = new Group();
  const malla = (material) => {
    const m = new Mesh(modelo.g, material);
    m.scale.setScalar(modelo.escala); m.position.set(...modelo.centro);
    return m;
  };
  const cuerpo = malla(vestir(new MeshStandardMaterial({ vertexColors: true, flatShading: true, ...bronce }), uniformes, false));
  cuerpo.castShadow = true; cuerpo.receiveShadow = true;
  const reflejo = new Group(); reflejo.scale.y = -1;
  // Primero solo profundidad: así el reflejo translúcido no deja ver su interior.
  const hondo = malla(vestir(new MeshStandardMaterial({ vertexColors: true, flatShading: true, colorWrite: false }), uniformes, false));
  hondo.renderOrder = -3;
  const copia = malla(vestir(new MeshStandardMaterial({ vertexColors: true, flatShading: true, transparent: true, ...bronce }), uniformes, true));
  copia.renderOrder = -2;
  reflejo.add(hondo, copia); grupo.add(cuerpo, reflejo);
  return { grupo, uniformes };
}

/* ---------- Decorado ---------- */

function entorno(renderer) {
  const e = new Scene(); e.background = new Color("#070d18");
  const panel = (p, w, h, color, fuerza) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza), side: DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0.5, 0); e.add(m);
  };
  panel([1, 6, 3], 7, 2.6, "#fff1dc", 7); // cenital cálido
  panel([-7, 2.5, 1], 1.6, 6, "#a6ecd2", 3.6); // lateral del toro
  panel([7, 2.5, 1], 1.6, 6, "#ffab98", 3.4); // lateral del oso
  panel([0, 1.5, 8], 9, 0.7, "#8ecbff", 2.2); // franja frontal fría
  panel([0, 2, -8], 12, 2, CIAN, 3);
  const g = new PMREMGenerator(renderer); const t = g.fromScene(e, 0.025).texture; g.dispose();
  return t;
}

function suelo() {
  const m = new Mesh(new PlaneGeometry(13, 9), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: "varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 v;
      float raya(float x){ float w = fwidth(x) * 1.1; return 1.0 - smoothstep(0.0, w, abs(fract(x - 0.5) - 0.5)); }
      void main(){
        float r = length(v / vec2(4.6, 3.0)); float f = 1.0 - smoothstep(0.25, 1.0, r);
        float g = max(raya(v.x * 2.0), raya(v.y * 2.0));
        vec3 tono = mix(vec3(0.18, 0.80, 0.52), vec3(0.95, 0.36, 0.28), smoothstep(-2.4, 2.4, v.x));
        tono = mix(tono, vec3(0.31, 0.76, 0.97), 0.62);
        gl_FragColor = vec4(tono, g * f * 0.26);
      }`,
  }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; m.renderOrder = -1;
  return m;
}

// Mercado al fondo: velas que suben tras el toro y caen tras el oso.
function velasDeFondo() {
  const n = 34; const m = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ transparent: true, opacity: 0.36, depthWrite: false }), n * 2);
  const o = new Object3D(); const r = azar(20261); let y = 0.5;
  for (let i = 0; i < n; i += 1) {
    const sube = i < n / 2; const d = (sube ? 0.15 : -0.15) + (r() - 0.5) * 0.40; const alto = Math.abs(d) + 0.03;
    const c = new Color(d >= 0 ? VERDE : ROJO).multiplyScalar(0.75);
    const x = (i - (n - 1) / 2) * 0.27; const medio = y + d / 2; const mecha = 0.06 + r() * 0.22;
    o.position.set(x, medio, -2.3); o.scale.set(0.15, alto, 0.06); o.updateMatrix(); m.setMatrixAt(i * 2, o.matrix); m.setColorAt(i * 2, c);
    o.scale.set(0.02, alto + mecha, 0.02); o.updateMatrix(); m.setMatrixAt(i * 2 + 1, o.matrix); m.setColorAt(i * 2 + 1, c);
    y = Math.max(0.25, y + d);
  }
  m.renderOrder = -4; m.frustumCulled = false;
  return m;
}

function polvo() {
  const n = 110; const r = azar(77); const p = new Float32Array(n * 3); const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    const x = (r() - 0.5) * 7.5;
    p.set([x, r() * 3, (r() - 0.5) * 3.6], i * 3);
    mezcla(mezcla(VERDE, CIAN, 0.4), mezcla(ROJO, "#ffb37a", 0.5), MathUtils.smoothstep(x, -1.5, 1.5)).toArray(c, i * 3);
  }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(p, 3)); g.setAttribute("color", new BufferAttribute(c, 3));
  return new Points(g, new PointsMaterial({ size: 0.022, vertexColors: true, transparent: true, opacity: 0.75, blending: AdditiveBlending, depthWrite: false }));
}

/* ---------- Escena ---------- */

/**
 * Monta la escena en el lienzo. `alFallar` avisa si se pierde el contexto.
 * Devuelve { modo(i), activar(si), puntero(x, y), foto(i, ancho, alto), destruir() }.
 */
export async function crearEscena(lienzo, { alFallar = () => {}, movil = false } = {}) {
  const renderer = new WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.debug.checkShaderErrors = false; // evita esperas y avisos del compilador de Windows
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const base = new URL("../models/", import.meta.url);
  let modelos;
  try {
    modelos = await Promise.all([
      cargarModelo(new URL("toro.bin", base), ["#b07a3e", "#e9cf9f", "#062a1c", "#4a2f1c"]),
      cargarModelo(new URL("oso.bin", base), ["#96755c", "#f0e0c6", "#300805", "#2a1c17"]),
    ]);
  } catch (error) { renderer.dispose(); throw error; }

  const escena = new Scene(); const camara = new PerspectiveCamera(24, 1, 0.5, 40);
  escena.environment = entorno(renderer); escena.environmentIntensity = 0.85;

  const toro = animal(modelos[0], { bronce: { metalness: 0.86, roughness: 0.36 }, ojo: "#12e07c", pecho: [0.1, 1.05, 0], cuello: [0.85, 1.28, 0], extra: [0, 0, 0.05], ritmo: 1.9, fase: 0 });
  const oso = animal(modelos[1], { bronce: { metalness: 0.84, roughness: 0.40 }, ojo: "#ff3a1c", pecho: [0.05, 1.35, 0], cuello: [0.15, 1.85, 0], extra: [0.004, 0.022, 0.006], ritmo: 1.1, fase: 1.7 });
  toro.grupo.position.set(-1.40, 0, -0.55); toro.grupo.rotation.y = -0.34; toro.grupo.scale.setScalar(1.06);
  oso.grupo.position.set(1.46, 0, -0.62); oso.grupo.rotation.y = Math.PI + 0.52; oso.grupo.scale.setScalar(0.98);
  escena.add(toro.grupo, oso.grupo);

  const sol = new DirectionalLight("#ffe9cc", 2.6); sol.position.set(1.2, 6, 4.2); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { left: -3.8, right: 3.8, top: 3.4, bottom: -2.6, near: 1, far: 13 });
  sol.shadow.mapSize.setScalar(movil ? 1024 : 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.02; sol.shadow.radius = 4;
  const contraToro = new PointLight("#2ef0a0", 34, 9, 2); contraToro.position.set(-2.9, 2.5, -2.2);
  const contraOso = new PointLight("#ff4a33", 34, 9, 2); contraOso.position.set(3.0, 2.7, -2.1);
  const tablero3d = new PointLight(CIAN, 5, 4, 2); tablero3d.position.set(0, 1.3, 2.6);
  escena.add(sol, contraToro, contraOso, tablero3d, new HemisphereLight("#7fb4e8", "#0a1020", 0.5));

  const sombra = new Mesh(new PlaneGeometry(14, 9), new ShadowMaterial({ opacity: 0.42, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; sombra.receiveShadow = true; sombra.renderOrder = -1;
  const motas = polvo(); escena.add(sombra, suelo(), velasDeFondo(), motas);

  // Tablero de funciones
  const FORMAS = formas(); const geo = new BoxGeometry(1, 1, 1);
  const brillo = new InstancedBufferAttribute(new Float32Array(PIEZAS), 1); geo.setAttribute("brillo", brillo);
  const matTablero = new MeshStandardMaterial({ metalness: 0.35, roughness: 0.32 });
  matTablero.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float brillo; varying float vB; varying float vAlto;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvB = brillo; vAlto = position.y + 0.5;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vB; varying float vAlto;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vB * (0.35 + 0.9 * vAlto * vAlto);");
  };
  const tablero = new InstancedMesh(geo, matTablero, PIEZAS);
  tablero.instanceMatrix.setUsage(DynamicDrawUsage); tablero.frustumCulled = false; tablero.receiveShadow = true;
  tablero.scale.setScalar(0.86); tablero.position.set(0, 0, 1.78); escena.add(tablero);

  const aux = new Object3D(); const tinte = new Color();
  const actual = FORMAS[0].map((q) => ({ p: [...q.p], s: [q.s[0], 0.006, q.s[2]], c: q.c.clone(), b: 0 }));
  const copiar = () => actual.map((q) => ({ p: [...q.p], s: [...q.s], c: q.c.clone(), b: q.b }));
  let origen = copiar(); let destino = FORMAS[0]; let inicio = 0; let modo = 0; let morfando = true; let giro = FORMAS[0].giro; let giroOrigen = giro;
  const inclinar = (g) => { giro = g; tablero.rotation.x = g; tablero.position.y = 0.01 + Math.sin(g) * 0.54; };
  inclinar(giro);
  const pintar = (i, q) => {
    aux.position.set(...q.p); aux.scale.set(...q.s); aux.updateMatrix(); tablero.setMatrixAt(i, aux.matrix);
    tablero.setColorAt(i, q.c); brillo.array[i] = q.b;
  };
  const morfar = (t) => {
    let fin = true; const ke = MathUtils.smoothstep(t - inicio, 0, 0.9); inclinar(giroOrigen + (destino.giro - giroOrigen) * ke);
    for (let i = 0; i < PIEZAS; i += 1) {
      const k = MathUtils.clamp((t - inicio - (i % 14) * 0.022) / 0.85, 0, 1); if (k < 1) fin = false;
      const e = 1 - (1 - k) ** 3; const [a, b] = [origen[i], destino[i]]; const q = actual[i];
      for (let c = 0; c < 3; c += 1) { q.p[c] = a.p[c] + (b.p[c] - a.p[c]) * e; q.s[c] = a.s[c] + (b.s[c] - a.s[c]) * e; }
      q.c.copy(tinte.copy(a.c).lerp(b.c, e)); q.b = a.b + (b.b - a.b) * e; pintar(i, q);
    }
    tablero.instanceMatrix.needsUpdate = true; tablero.instanceColor.needsUpdate = true; brillo.needsUpdate = true;
    morfando = !fin;
  };

  // Encuadre: caben los dos animales de cuernos a garras en cualquier proporción.
  let densidad = Math.min(window.devicePixelRatio || 1, movil ? 1.5 : 1.75); let distancia = 12;
  const encuadrar = (ancho, alto) => {
    camara.aspect = ancho / alto; const v = Math.tan(MathUtils.degToRad(camara.fov / 2));
    distancia = Math.max(2.98 / (v * camara.aspect), 1.72 / v); camara.updateProjectionMatrix();
  };
  const medir = () => {
    const { clientWidth: w, clientHeight: h } = lienzo; if (!w || !h) return;
    renderer.setPixelRatio(densidad); renderer.setSize(w, h, false); encuadrar(w, h);
  };

  const raton = new Vector2(); const suave = new Vector2(); let t = 0;
  const dibujar = () => {
    const x = suave.x; const y = suave.y;
    camara.position.set(Math.sin(x * 0.16) * distancia, 1.18 + distancia * (0.13 - y * 0.035), Math.cos(x * 0.16) * distancia);
    camara.lookAt(0, 0.80, 0);
    for (const [a, lado] of [[toro, 1], [oso, -1]]) {
      a.uniformes.uT.value = t;
      // El toro gira hacia el ratón y el oso también; cada uno desde su lado.
      a.uniformes.uGiro.value.set(lado * (-0.10 + x * 0.16 * lado) + (lado > 0 ? -0.04 : 0.02), -y * 0.10 * -1);
    }
    motas.position.y = Math.sin(t * 0.25) * 0.10; motas.rotation.y = Math.sin(t * 0.08) * 0.10;
    renderer.render(escena, camara);
  };

  let activa = false; let previo = 0; let cuadro = 0; let lentos = 0; let medidos = 0;
  const bucle = (ahora) => {
    if (!activa) return;
    cuadro = requestAnimationFrame(bucle);
    const paso = Math.min((ahora - previo) / 1000, 0.1); previo = ahora; t += paso;
    // Si el equipo no llega a 45 imágenes por segundo, se baja la resolución.
    if (paso < 0.1) { medidos += 1; if (paso > 0.022) lentos += 1; }
    if (medidos >= 90) { if (lentos > 45 && densidad > 0.8) { densidad = Math.max(0.8, densidad * 0.8); medir(); } medidos = 0; lentos = 0; }
    suave.lerp(raton, 1 - Math.exp(-paso * 3.2));
    if (morfando) morfar(t);
    dibujar();
  };

  const observador = new ResizeObserver(() => { medir(); dibujar(); });
  const perdido = (e) => { e.preventDefault(); api.activar(false); alFallar(); };
  lienzo.addEventListener("webglcontextlost", perdido);

  const api = {
    modo(i) {
      if (i === modo) return; modo = i; destino = FORMAS[i]; inicio = t; morfando = true;
      origen = copiar(); giroOrigen = giro;
      if (!activa) { inicio = t - 5; morfar(t); dibujar(); }
    },
    activar(si) {
      if (si === activa) return; activa = si;
      if (si) { previo = performance.now(); medidos = 0; lentos = 0; cuadro = requestAnimationFrame(bucle); } else cancelAnimationFrame(cuadro);
    },
    puntero(x, y) { raton.set(x, y); },
    // Imagen fija de una función, para generar las reservas sin 3D.
    foto(i, ancho, alto) {
      renderer.setPixelRatio(1); renderer.setSize(ancho, alto, false); encuadrar(ancho, alto);
      api.modo(i); t += 5; morfar(t); dibujar();
    },
    destruir() { api.activar(false); observador.disconnect(); lienzo.removeEventListener("webglcontextlost", perdido); renderer.dispose(); },
  };

  medir(); morfar(0);
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  await renderer.compileAsync(escena, camara);
  dibujar(); observador.observe(lienzo);
  return api;
}
