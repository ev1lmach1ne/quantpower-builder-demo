// Escena 3D de la portada: toro y oso de bronce frente a frente sobre un pedestal
// cuyo frente es un tablero en relieve que dibuja cada función de la versión.
// Se carga en diferido desde portada.js; sin ella la portada muestra la imagen fija.
import {
  ACESFilmicToneMapping, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide,
  DynamicDrawUsage, ExtrudeGeometry, Group, HemisphereLight, InstancedBufferAttribute, InstancedMesh, MathUtils, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  PointLight, Scene, Shape, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
} from "./vendor/three/three.module.min.js";

const CIAN = "#4fc3f7"; const VERDE = "#2ecc71"; const ROJO = "#e74c3c"; const ORO = "#ffc65c";
const PIEZAS = 100;

/* ---------- Tablero: un relieve por función. Todo con datos de ejemplo simulados ---------- */
// Medidas del frente inclinado: x a lo ancho, z hacia abajo, y sale del tablero.
const ANCHO = 4.7; const ALTO = 1.16; const GRAFICO = { x: -0.83, ancho: 2.86, alto: 0.98 };

// Solapamiento en el tiempo entre los siete sistemas de ejemplo (la misma
// matriz simulada que muestra la captura de «Cartera de sistemas»), de A a G.
const SOLAPE = [
  [100, 89, 38, 42, 38, 40, 43], [89, 100, 39, 42, 39, 40, 42], [38, 39, 100, 40, 39, 39, 41],
  [42, 42, 40, 100, 45, 43, 43], [38, 39, 39, 45, 100, 46, 41], [40, 40, 39, 43, 46, 100, 39],
  [43, 42, 41, 43, 41, 39, 100],
];
// Volatilidad anual de cada sistema de ejemplo con los pesos aplicados (A a G).
const VOLATILIDAD = [3.3, 3.4, 4.0, 4.6, 4.7, 4.6, 4.6];
const SISTEMAS = ["A", "B", "C", "D", "E", "F", "G"];

// Azar con semilla: la escena sale igual en cada visita.
function azar(semilla) {
  let s = semilla;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
const mezcla = (a, b, t) => new Color(a).lerp(new Color(b), t);
const vacia = () => ({ p: [GRAFICO.x, -0.02, 0], s: [0.001, 0.001, 0.001], c: new Color("#17395c"), b: 0 });

// Cada forma: bloques en relieve y, además, lo que se rotula en la chapa.
function formas() {
  const lista = [];
  const nueva = (hacer) => { const f = Array.from({ length: PIEZAS }, vacia); f.rotulos = []; hacer(f); lista.push(f); };
  const { ancho, alto } = GRAFICO;
  // u y v van de 0 a 1 dentro del gráfico, con v hacia arriba.
  const pon = (f, i, u, v, w, h, relieve, color, brillo) => {
    f[i] = { p: [GRAFICO.x + (u - 0.5) * ancho, relieve / 2, (0.5 - v) * alto], s: [w * ancho, relieve, h * alto], c: new Color(color).multiplyScalar(0.62), b: brillo * 1.25 };
  };

  // 1. Matriz de solapamiento: la pareja que se repite, en oro
  nueva((f) => {
    for (let i = 0; i < 49; i += 1) {
      const [a, b] = [i % 7, Math.floor(i / 7)]; const v = SOLAPE[b][a] / 100; const pareja = v > 0.8 && v < 1;
      const color = pareja ? ORO : v === 1 ? CIAN : mezcla("#12304f", "#2d7fb4", (v - 0.37) * 9);
      pon(f, i, 0.12 + a * 0.127, 1 - (b + 0.5) / 7, 0.116, 0.124, pareja ? 0.15 : v === 1 ? 0.085 : 0.035, color, pareja ? 0.75 : v === 1 ? 0.30 : 0.10);
    }
    SISTEMAS.forEach((n, i) => f.rotulos.push([n, 0.022, 1 - (i + 0.5) / 7, "center"]));
    f.cifra = ["89 %", "A y B, a la vez"];
  });
  // 2. Pesos: la barra es la volatilidad que le queda a cada sistema
  nueva((f) => {
    VOLATILIDAD.forEach((v, i) => {
      const u = 0.09 + i * 0.137; const h = v / 5.4;
      for (let n = 0; n < 7; n += 1) pon(f, i * 7 + n, u, 0.13 + ((n + 0.5) / 7) * h, 0.088, h / 7 - 0.012, 0.09, mezcla("#1d5f92", i < 2 ? ORO : CIAN, 0.25 + n * 0.125), 0.10 + n * 0.055);
      f.rotulos.push([SISTEMAS[i], u, 0.045, "center"]);
    });
    f.cifra = ["14 %", "del riesgo, cada uno"];
  });
  // 3. Prop firms: recorridos simulados entre el objetivo y el límite de pérdida
  nueva((f) => {
    const r = azar(4211); let k = 0;
    for (const deriva of [0.048, -0.036, 0.030, -0.052, 0.062]) {
      let y = 0.46; let fin = false;
      const tramo = [];
      for (let n = 0; n < 18; n += 1) {
        tramo.push(y); if (fin) continue;
        y += (r() - 0.5) * 0.15 + deriva; if (y >= 0.88) { y = 0.88; fin = true; } if (y <= 0.10) { y = 0.10; fin = true; }
      }
      const ultimo = tramo.findIndex((v) => v === 0.88 || v === 0.10); const largo = ultimo < 0 ? 18 : ultimo + 1;
      const color = tramo.at(-1) >= 0.88 ? VERDE : tramo.at(-1) <= 0.10 ? ROJO : CIAN;
      for (let n = 0; n < 18; n += 1, k += 1) if (n < largo) pon(f, k, 0.05 + n * 0.053, tramo[n], 0.048, 0.050, 0.05 + n * 0.003, color, 0.42);
    }
    pon(f, 90, 0.5, 0.955, 1, 0.012, 0.03, VERDE, 1.1); pon(f, 91, 0.5, 0.025, 1, 0.012, 0.03, ROJO, 1.1);
    f.cifra = ["Objetivo", "o límite: ¿qué llega antes?"];
  });
  // 4. Exportación: arriba el motor, abajo la plataforma; las mismas velas
  nueva((f) => {
    const r = azar(977); let y = 0.12;
    for (let n = 0; n < 15; n += 1) {
      const d = (r() - 0.41) * 0.25; const [lo, hi] = [Math.min(y, y + d), Math.max(y, y + d)]; const m1 = r() * 0.045; const m2 = r() * 0.045; const u = 0.05 + n * 0.064;
      for (const fila of [0, 1]) {
        const base = fila ? 0.02 : 0.53; const color = fila ? (d >= 0 ? VERDE : ROJO) : (d >= 0 ? CIAN : "#2a76a8");
        pon(f, n * 4 + fila * 2, u, base + (lo + hi) / 2, 0.042, hi - lo + 0.016, 0.085, color, 0.34);
        pon(f, n * 4 + fila * 2 + 1, u, base + (lo - m1 + hi + m2) / 2, 0.006, hi - lo + m1 + m2, 0.035, color, 0.34);
      }
      y = MathUtils.clamp(y + d, 0.05, 0.38);
    }
    f.filas = [["Motor", 0.75], ["NinjaTrader 8", 0.25]];
  });
  // 5. Analizador: relieve de un estudio de patrones
  nueva((f) => {
    for (let i = 0; i < 98; i += 1) {
      const [a, b] = [i % 14, Math.floor(i / 14)]; const [x, z] = [(a - 6.5) / 6.5, (b - 3) / 3];
      const v = Math.min(1, Math.exp(-((x + 0.35) ** 2 * 5 + (z - 0.1) ** 2 * 2.2)) + 0.62 * Math.exp(-((x - 0.55) ** 2 * 9 + (z + 0.3) ** 2 * 3)) + 0.04);
      const color = v > 0.72 ? mezcla(CIAN, ORO, (v - 0.72) * 3.6) : mezcla("#112b49", CIAN, v * 1.35);
      pon(f, i, 0.035 + a * 0.0715, 1 - (b + 0.5) / 7, 0.063, 0.124, 0.025 + v * 0.20, color, 0.08 + v * 0.45);
    }
    f.cifra = ["3 vistas", "en el catálogo"];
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

function vestir(material, uniformes) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        attribute vec4 dato; varying float vOjo;
        uniform float uT, uFase, uRitmo; uniform vec2 uGiro; uniform vec3 uPecho, uCuello, uExtra;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        ${DEFORMA}
        float m = dato.x * 255.0 / 64.0; vOjo = 1.0 - min(abs(m - 2.0), 1.0);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vOjo; uniform vec3 uOjo;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uOjo * smoothstep(0.70, 0.98, vOjo);");
  };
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
  const cuerpo = malla(vestir(new MeshStandardMaterial({ vertexColors: true, flatShading: true, ...bronce }), uniformes));
  cuerpo.castShadow = true; cuerpo.receiveShadow = true;
  grupo.add(cuerpo);
  return { grupo, uniformes };
}

/* ---------- Decorado ---------- */

export function entorno(renderer) {
  const e = new Scene(); e.background = new Color("#070d18");
  const panel = (p, w, h, color, fuerza) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza), side: DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0.5, 0); e.add(m);
  };
  panel([1, 6, 3], 7, 2.6, "#fff1dc", 7); // cenital cálido
  panel([-7, 2.5, 1], 1.6, 6, "#cfeaff", 3.8); // lateral frío
  panel([7, 2.5, 1], 1.6, 6, "#ffdcb8", 3.8); // lateral cálido
  panel([0, 1.5, 8], 9, 0.7, "#8ecbff", 2.2); // franja frontal fría
  panel([0, 2, -8], 12, 2, CIAN, 3);
  const g = new PMREMGenerator(renderer); const t = g.fromScene(e, 0.025).texture; g.dispose();
  return t;
}

// Pedestal de una pieza: arriba, las figuras; delante, la cara inclinada del tablero.
const CARA = { z0: 1.02, z1: 1.80, y1: -0.98 };
function pedestal() {
  const perfil = new Shape([[-1.75, 0], [CARA.z0, 0], [CARA.z1, CARA.y1], [CARA.z1, -1.16], [-1.75, -1.16]].map(([z, y]) => new Vector2(z, y)));
  const g = new ExtrudeGeometry(perfil, { depth: 5.36, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2 });
  g.translate(0, 0, -2.68); g.rotateY(-Math.PI / 2);
  const m = new Mesh(g, new MeshStandardMaterial({ color: "#0a1528", metalness: 0, roughness: 0.92, envMapIntensity: 0.22, flatShading: true }));
  m.receiveShadow = true;
  return m;
}

// Chapa grabada: título de ejes, cifras y retícula, dibujados en un lienzo 2D.
function chapa() {
  const c = document.createElement("canvas"); c.width = 1880; c.height = 464; const x = c.getContext("2d");
  const textura = new CanvasTexture(c); textura.colorSpace = SRGBColorSpace; textura.anisotropy = 8;
  const px = (u) => ((GRAFICO.x + (u - 0.5) * GRAFICO.ancho) / ANCHO + 0.5) * c.width;
  const py = (v) => ((0.5 - v) * GRAFICO.alto / ALTO + 0.5) * c.height;
  const letra = (t, peso) => `${peso} ${t}px "Segoe UI", system-ui, sans-serif`;
  const grabar = (f) => {
    x.clearRect(0, 0, c.width, c.height);
    x.strokeStyle = "#4fc3f71f"; x.lineWidth = 2; x.beginPath();
    for (let v = 0; v <= 1.001; v += 0.25) { x.moveTo(px(0), py(v)); x.lineTo(px(1), py(v)); } x.stroke();
    x.textBaseline = "middle";
    for (const [t, u, v, a] of f.rotulos) { x.font = letra(38, 600); x.textAlign = a; x.fillStyle = "#9fc4e6"; x.fillText(t, px(u), py(v)); }
    x.textAlign = "left"; const iz = px(1) + 74; const tope = c.width - iz - 34;
    const cabe = (t, tam, peso) => { let n = tam; do { x.font = letra(n, peso); n -= 2; } while (x.measureText(t).width > tope && n > 20); };
    if (f.cifra) {
      cabe(f.cifra[0], 158, 700); x.fillStyle = "#ffd58a"; x.fillText(f.cifra[0], iz - 4, c.height * 0.42);
      cabe(f.cifra[1], 46, 500); x.fillStyle = "#c4dcf2"; x.fillText(f.cifra[1], iz, c.height * 0.72);
    }
    for (const [i, [t, v]] of (f.filas || []).entries()) { cabe(t, 74, 650); x.fillStyle = i ? "#8fe6b2" : "#8fdcff"; x.fillText(t, iz, py(v)); }
    textura.needsUpdate = true;
  };
  return { textura, grabar };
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

  const escena = new Scene(); const camara = new PerspectiveCamera(22, 1, 0.5, 40);
  escena.environment = entorno(renderer); escena.environmentIntensity = 0.95;

  const toro = animal(modelos[0], { bronce: { metalness: 0.88, roughness: 0.34 }, ojo: "#12e07c", pecho: [0.1, 1.05, 0], cuello: [0.85, 1.28, 0], extra: [0, 0, 0.05], ritmo: 1.9, fase: 0 });
  const oso = animal(modelos[1], { bronce: { metalness: 0.86, roughness: 0.38 }, ojo: "#ff3a1c", pecho: [0.2, 1.05, 0], cuello: [0.80, 1.34, 0], extra: [0.010, 0.030, 0], ritmo: 1.1, fase: 1.7 });
  // Cara a cara y girados hacia quien mira, para que se lean las dos cabezas.
  toro.grupo.position.set(-1.50, 0, -0.44); toro.grupo.rotation.y = -0.60; toro.grupo.scale.setScalar(1.02);
  oso.grupo.position.set(1.66, 0, -0.52); oso.grupo.rotation.y = Math.PI + 0.74; oso.grupo.scale.setScalar(1.13);
  escena.add(toro.grupo, oso.grupo, pedestal());

  const sol = new DirectionalLight("#fff0d8", 2.9); sol.position.set(0.6, 6, 4.4); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { left: -3.6, right: 3.6, top: 3.2, bottom: -2.8, near: 1, far: 13 });
  sol.shadow.mapSize.setScalar(movil ? 1024 : 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.02; sol.shadow.radius = 5;
  const contraToro = new PointLight("#bfe6ff", 20, 9, 2); contraToro.position.set(-2.7, 2.7, -2.2);
  const contraOso = new PointLight("#ffc9a0", 20, 9, 2); contraOso.position.set(2.8, 2.7, -2.2);
  escena.add(sol, contraToro, contraOso, new HemisphereLight("#a9c9ec", "#0a1020", 0.55));

  // Tablero de funciones
  const FORMAS = formas(); const geo = new BoxGeometry(1, 1, 1);
  const cara = new Group(); cara.position.set(0, CARA.y1 / 2, (CARA.z0 + CARA.z1) / 2);
  cara.rotation.x = Math.atan2(-CARA.y1, CARA.z1 - CARA.z0); cara.translateY(0.042); escena.add(cara);
  const cristal = new Mesh(new BoxGeometry(ANCHO + 0.10, 0.02, ALTO + 0.02), new MeshLambertMaterial({ color: "#0b1a30" }));
  const marco = new Mesh(new BoxGeometry(ANCHO + 0.14, 0.012, ALTO + 0.06), new MeshStandardMaterial({ color: "#c08a48", metalness: 0.9, roughness: 0.32 }));
  const { textura, grabar } = chapa(); grabar(FORMAS[0]);
  const matRotulo = new MeshBasicMaterial({ map: textura, transparent: true, depthWrite: false, toneMapped: false });
  const rotulo = new Mesh(new PlaneGeometry(ANCHO, ALTO), matRotulo); rotulo.rotation.x = -Math.PI / 2; rotulo.position.y = 0.013;
  marco.position.y = -0.006; cara.add(marco, cristal, rotulo);
  const brillo = new InstancedBufferAttribute(new Float32Array(PIEZAS), 1); geo.setAttribute("brillo", brillo);
  const matTablero = new MeshStandardMaterial({ metalness: 0, roughness: 0.85, envMapIntensity: 0.06 });
  matTablero.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float brillo; varying float vB; varying float vAlto;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvB = brillo; vAlto = position.y + 0.5;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vB; varying float vAlto;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vB * (0.35 + 0.9 * vAlto * vAlto);");
  };
  const tablero = new InstancedMesh(geo, matTablero, PIEZAS);
  tablero.instanceMatrix.setUsage(DynamicDrawUsage); tablero.frustumCulled = false; tablero.receiveShadow = true;
  tablero.position.y = 0.01; cara.add(tablero);

  const aux = new Object3D(); const tinte = new Color();
  const actual = FORMAS[0].map((q) => ({ p: [...q.p], s: [q.s[0], 0.006, q.s[2]], c: q.c.clone(), b: 0 }));
  const copiar = () => actual.map((q) => ({ p: [...q.p], s: [...q.s], c: q.c.clone(), b: q.b }));
  let origen = copiar(); let destino = FORMAS[0]; let inicio = 0; let modo = 0; let morfando = true; let grabado = 0;
  const pintar = (i, q) => {
    aux.position.set(...q.p); aux.scale.set(...q.s); aux.updateMatrix(); tablero.setMatrixAt(i, aux.matrix);
    tablero.setColorAt(i, q.c); brillo.array[i] = q.b;
  };
  const morfar = (t) => {
    let fin = true; const ke = (t - inicio) / 0.9; matRotulo.opacity = MathUtils.clamp(Math.abs(ke - 0.45) * 2.6 - 0.15, 0, 1);
    // El rótulo se apaga, cambia a oscuras y vuelve a encenderse.
    if (ke >= 0.45 && grabado !== modo) { grabado = modo; grabar(destino); }
    if (ke < 1) fin = false; else matRotulo.opacity = 1;
    for (let i = 0; i < PIEZAS; i += 1) {
      const k = MathUtils.clamp((t - inicio - (i % 14) * 0.022) / 0.85, 0, 1); if (k < 1) fin = false;
      const e = 1 - (1 - k) ** 3; const [a, b] = [origen[i], destino[i]]; const q = actual[i];
      for (let c = 0; c < 3; c += 1) { q.p[c] = a.p[c] + (b.p[c] - a.p[c]) * e; q.s[c] = a.s[c] + (b.s[c] - a.s[c]) * e; }
      q.c.copy(tinte.copy(a.c).lerp(b.c, e)); q.b = a.b + (b.b - a.b) * e; pintar(i, q);
    }
    tablero.instanceMatrix.needsUpdate = true; tablero.instanceColor.needsUpdate = true; brillo.needsUpdate = true;
    morfando = !fin;
  };

  // Encuadre: caben el pedestal y las dos figuras en cualquier proporción.
  let densidad = Math.min(window.devicePixelRatio || 1, movil ? 1.5 : 1.75); let distancia = 12;
  const encuadrar = (ancho, alto) => {
    camara.aspect = ancho / alto; const v = Math.tan(MathUtils.degToRad(camara.fov / 2));
    distancia = 1.35 + Math.max(2.92 / (v * camara.aspect), 1.78 / v); camara.updateProjectionMatrix();
  };
  const medir = () => {
    const { clientWidth: w, clientHeight: h } = lienzo; if (!w || !h) return;
    renderer.setPixelRatio(densidad); renderer.setSize(w, h, false); encuadrar(w, h);
  };

  const raton = new Vector2(); const suave = new Vector2(); let t = 0;
  const dibujar = () => {
    const x = suave.x; const y = suave.y;
    camara.position.set(Math.sin(x * 0.13) * distancia, 0.42 + distancia * (0.17 - y * 0.03), Math.cos(x * 0.13) * distancia);
    camara.lookAt(0, 0.42, 0);
    for (const [a, lado] of [[toro, 1], [oso, -1]]) {
      a.uniformes.uT.value = t;
      // El toro gira hacia el ratón y el oso también; cada uno desde su lado.
      a.uniformes.uGiro.value.set(lado * (-0.10 + x * 0.16 * lado) + (lado > 0 ? -0.04 : 0.02), -y * 0.10 * -1);
    }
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
      origen = copiar();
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
