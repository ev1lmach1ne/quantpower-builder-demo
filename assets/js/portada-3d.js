// Escena 3D de la portada: toro y oso frente a frente, mitad red de datos y mitad sólidos.
// Modelos y destello de los ojos hechos en Blender (web/tools/toro3d del repositorio privado).
// Se carga en diferido desde portada.js; sin ella la portada muestra la imagen fija.
import {
  ACESFilmicToneMapping, AdditiveBlending, Bone, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, ExtrudeGeometry, Group,
  HemisphereLight, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, PointLight, Quaternion, Scene, Shape, Skeleton, SkinnedMesh, TextureLoader, Vector2, Vector3, WebGLRenderer,
} from "./vendor/three/three.module.min.js";

/* ---------- Animales: malla, huesos y animación ---------- */

// Un archivo por animal: triángulos sólidos, aristas de la red, pesos y las poses de cada hueso a 30 por segundo.
async function cargarAnimal(url, tonos) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`No se pudo leer ${url}`);
  const b = await r.arrayBuffer(); const [nv, nt, nl, nb, nf, fps] = new Uint32Array(b, 0, 6);
  let o = 24; const lee = (Tipo, n) => { const v = new Tipo(b, o, n); o += v.byteLength; return v; };
  const tri = lee(Uint16Array, nt * 3); const lineas = lee(Uint16Array, nl * 2); const crudo = lee(Int16Array, nv * 3);
  const giros = lee(Int16Array, nf * nb * 4); const sitios = lee(Int16Array, nf * nb * 3);
  const dato = lee(Uint8Array, nv * 2); const hueso = lee(Uint8Array, nv * 4); const peso = lee(Uint8Array, nv * 4);
  const pos = Float32Array.from(crudo, (v) => v / 32767 * 4); const color = new Float32Array(nv * 3); const paleta = tonos.map((t) => new Color(t));
  for (let i = 0; i < nv; i += 1) {
    const luz = 0.12 + 0.88 * (dato[i * 2 + 1] / 255) ** 1.5; paleta[dato[i * 2]].toArray(color, i * 3);
    for (let c = 0; c < 3; c += 1) color[i * 3 + c] *= luz;
  }
  const g = new BufferGeometry(); g.setIndex(new BufferAttribute(tri, 1));
  g.setAttribute("position", new BufferAttribute(pos, 3)); g.setAttribute("color", new BufferAttribute(color, 3));
  g.setAttribute("skinIndex", new BufferAttribute(hueso, 4)); g.setAttribute("skinWeight", new BufferAttribute(peso, 4, true));
  const base = { pos, hueso, peso };
  return { g, red: tejerRed(base, lineas), ojos: buscarOjos(base, dato, nv), giros, sitios, nb, nf, fps };
}

function conHuesos(P, I, H, W, extra = {}) {
  const g = new BufferGeometry(); g.setIndex(I); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(H), 4)); g.setAttribute("skinWeight", new BufferAttribute(new Uint8Array(W), 4, true));
  for (const [n, [v, t]] of Object.entries(extra)) g.setAttribute(n, new BufferAttribute(new Float32Array(v), t));
  return g;
}

// La red: cada arista es un prisma fino y cada nudo un octaedro, con los mismos huesos que el cuerpo.
function tejerRed({ pos, hueso, peso }, lineas) {
  const P = []; const H = []; const W = []; const C = []; const I = [];
  const punto = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  const vertice = (p, i, c) => { P.push(...p); H.push(...hueso.subarray(i * 4, i * 4 + 4)); W.push(...peso.subarray(i * 4, i * 4 + 4)); C.push(c, c, c); return P.length / 3 - 1; };
  const r = 0.0052; const n = 0.0145; const a = new Vector3(); const e = new Vector3(); const f = new Vector3();
  for (let k = 0; k < lineas.length; k += 2) {
    const [i, j] = [lineas[k], lineas[k + 1]]; const p = punto(i); const q = punto(j);
    a.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); e.set(0, 1, 0); if (Math.abs(a.y) > 0.9) e.set(1, 0, 0);
    e.cross(a).normalize(); f.crossVectors(a, e); const v = [];
    for (const [c, x] of [[p, i], [q, j]]) for (let m = 0; m < 3; m += 1) {
      const u = Math.cos(m * 2.0944) * r; const w = Math.sin(m * 2.0944) * r;
      v.push(vertice([c[0] + e.x * u + f.x * w, c[1] + e.y * u + f.y * w, c[2] + e.z * u + f.z * w], x, 0.55));
    }
    for (let m = 0; m < 3; m += 1) { const s = (m + 1) % 3; I.push(v[m], v[s], v[m + 3], v[s], v[s + 3], v[m + 3]); }
  }
  for (const i of new Set(lineas)) {
    const p = punto(i); const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((d) => vertice(p.map((c, m) => c + d[m] * n), i, 1));
    for (const x of [0, 1]) for (const y of [2, 3]) for (const z of [4, 5]) I.push(v[x], v[y], v[z]);
  }
  return conHuesos(P, I, H, W, { color: [C, 3] });
}

// Un cuadrado por ojo, siempre de frente a la cámara, para el destello.
function buscarOjos({ pos, hueso, peso }, dato, nv) {
  const P = []; const H = []; const W = []; const E = []; const I = [];
  for (const lado of [1, -1]) {
    const c = [0, 0, 0]; let n = 0; let u = 0;
    for (let i = 0; i < nv; i += 1) if (dato[i * 2] === 2 && Math.sign(pos[i * 3 + 2]) === lado) { n += 1; u = i; for (let m = 0; m < 3; m += 1) c[m] += pos[i * 3 + m]; }
    const k = P.length / 3;
    for (const e of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(c[0] / n, c[1] / n, c[2] / n); H.push(...hueso.subarray(u * 4, u * 4 + 4)); W.push(...peso.subarray(u * 4, u * 4 + 4)); E.push(...e); }
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  return conHuesos(P, I, H, W, { esquina: [E, 2] });
}

function moverRed(material, uniformes) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vPulso; uniform float uT, uFase;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPulso = pow(0.5 + 0.5 * sin(position.x * 4.0 + position.y * 2.0 - uT * 2.9452 + uFase), 6.0);");
    // Una onda de luz recorre la red hacia la parte sólida.
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vPulso; uniform float uGolpe;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= 0.75 + 1.1 * vPulso + 1.6 * uGolpe;");
  };
  return material;
}

function destello(material, uniformes) {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 esquina; varying vec2 vEsq; uniform float uT, uFase, uFuria;")
      .replace("#include <project_vertex>", `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        float tam = 0.17 * (1.0 + 0.10 * sin(uT * 2.3 + uFase) + 0.05 * sin(uT * 7.1 + uFase) + 0.40 * uFuria);
        float gira = 0.06 * sin(uT * 0.6 + uFase); vEsq = esquina;
        mvPosition.xy += mat2(cos(gira), sin(gira), -sin(gira), cos(gira)) * esquina * tam; mvPosition.z += 0.075;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vEsq; uniform sampler2D uTex; uniform vec3 uOjo;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float brillo = texture2D(uTex, vEsq * 0.5 + 0.5).r;
        diffuseColor = vec4(mix(min(uOjo, vec3(1.0)), vec3(1.0), smoothstep(0.55, 1.0, brillo)), min(brillo * 1.25, 1.0));`);
  };
  return material;
}

const Q0 = new Quaternion(); const Q1 = new Quaternion();
function animal(modelo, { metal, ojo, red, tex, fase }) {
  const u = { uT: { value: 0 }, uFase: { value: fase }, uFuria: { value: 0 }, uGolpe: { value: 0 }, uOjo: { value: new Color(ojo).multiplyScalar(1.6) }, uTex: { value: tex } };
  const grupo = new Group(); const huesos = Array.from({ length: modelo.nb }, () => new Bone()); grupo.add(...huesos);
  // Las poses ya vienen respecto a la postura neutra: no hace falta deshacerla.
  const esqueleto = new Skeleton(huesos, huesos.map(() => new Matrix4()));
  const malla = (g, material) => { const m = new SkinnedMesh(g, material); m.bind(esqueleto, new Matrix4()); m.frustumCulled = false; grupo.add(m); return m; };
  const cuerpo = malla(modelo.g, new MeshStandardMaterial({ vertexColors: true, flatShading: true, side: DoubleSide, ...metal })); cuerpo.castShadow = true; cuerpo.receiveShadow = true;
  malla(modelo.red, moverRed(new MeshBasicMaterial({ vertexColors: true, color: new Color(red) }), u)).castShadow = true;
  malla(modelo.ojos, destello(new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }), u)).renderOrder = 2;
  const { giros, sitios, nb, nf, fps } = modelo;
  const posar = (t) => {
    const x = (t * fps) % nf; const a = Math.floor(x); const c = (a + 1) % nf; const k = x - a;
    for (let h = 0; h < nb; h += 1) {
      const i = (a * nb + h) * 4; const j = (c * nb + h) * 4; const p = (a * nb + h) * 3; const q = (c * nb + h) * 3;
      Q0.set(giros[i], giros[i + 1], giros[i + 2], giros[i + 3]).normalize(); Q1.set(giros[j], giros[j + 1], giros[j + 2], giros[j + 3]).normalize();
      huesos[h].quaternion.copy(Q0.slerp(Q1, k));
      huesos[h].position.set(...[0, 1, 2].map((m) => (sitios[p + m] * (1 - k) + sitios[q + m] * k) / 32767 * 4));
    }
  };
  return { grupo, u, posar, duracion: nf / fps };
}

// Chispas del choque: salen del punto de contacto y caen.
function chispas(tex, n = 46) {
  const g = new BufferGeometry(); const P = new Float32Array(n * 12); const E = []; const I = []; const V = []; let s = 7; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i += 1) {
    const a = azar() * Math.PI * 2; const r = 0.5 + azar() * 2.1; V.push([Math.cos(a) * r * 0.8, 0.6 + azar() * 2.4, Math.sin(a) * r * 0.7 + 0.5, 0.35 + azar() * 0.5]);
    E.push(-1, -1, 1, -1, 1, 1, -1, 1); const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  g.setIndex(I); g.setAttribute("position", new BufferAttribute(P, 3)); g.setAttribute("esquina", new BufferAttribute(new Float32Array(E), 2));
  const u = { uTex: { value: tex }, uVida: { value: 0 } };
  const material = new MeshBasicMaterial({ blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 esquina; varying vec2 vEsq; uniform float uVida;")
      .replace("#include <project_vertex>", "vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0); vEsq = esquina; mvPosition.xy += esquina * 0.055 * uVida; gl_Position = projectionMatrix * mvPosition;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vEsq; uniform sampler2D uTex; uniform float uVida;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat b = texture2D(uTex, vEsq * 0.5 + 0.5).r; diffuseColor = vec4(mix(vec3(1.0, 0.62, 0.25), vec3(1.0), b), min(1.0, b * 1.6) * uVida);");
  };
  const malla = new Mesh(g, material); malla.frustumCulled = false; malla.renderOrder = 3;
  return { malla, mover(dt) {
    malla.visible = dt > 0 && dt < 0.85; if (!malla.visible) return; u.uVida.value = Math.max(0, 1 - dt / 0.8) ** 0.7;
    V.forEach(([x, y, z, v], i) => { const q = Math.min(dt, v * 1.4); for (let k = 0; k < 4; k += 1) { P[i * 12 + k * 3] = x * q; P[i * 12 + k * 3 + 1] = y * q - 3.4 * q * q; P[i * 12 + k * 3 + 2] = z * q; } });
    g.attributes.position.needsUpdate = true;
  } };
}

/* ---------- Decorado ---------- */

export function entorno(renderer, frio = false) {
  const e = new Scene(); e.background = new Color("#070d18");
  const panel = (p, w, h, color, fuerza) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(fuerza), side: DoubleSide }));
    m.position.set(...p); m.lookAt(0, 0.5, 0); e.add(m);
  };
  panel([1, 6, 3], 7, 2.6, frio ? "#f1f7ff" : "#fff1dc", 7); // cenital
  panel([-7, 2.5, 1], 1.6, 6, "#cfeaff", 3.8); // lateral frío
  panel([7, 2.5, 1], 1.6, 6, frio ? "#ffd9d2" : "#ffdcb8", 3.8); // lateral cálido
  panel([0, 1.5, 8], 9, 0.7, "#8ecbff", 2.2); // franja frontal fría
  panel([0, 2, -8], 12, 2, "#4fc3f7", 3);
  const g = new PMREMGenerator(renderer); const t = g.fromScene(e, 0.025).texture; g.dispose();
  return t;
}

// Base de una pieza, con las esquinas redondeadas y un filete de luz debajo.
function losa(ancho, z0, z1, alto, y, material) {
  const r = 0.16; const x = ancho / 2; const p = new Shape();
  p.moveTo(-x + r, -z1); p.lineTo(x - r, -z1); p.quadraticCurveTo(x, -z1, x, -z1 + r); p.lineTo(x, -z0 - r); p.quadraticCurveTo(x, -z0, x - r, -z0);
  p.lineTo(-x + r, -z0); p.quadraticCurveTo(-x, -z0, -x, -z0 - r); p.lineTo(-x, -z1 + r); p.quadraticCurveTo(-x, -z1, -x + r, -z1);
  const g = new ExtrudeGeometry(p, { depth: alto, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1, curveSegments: 6 });
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  const m = new Mesh(g, material); m.receiveShadow = true;
  return m;
}
function base() {
  const g = new Group();
  g.add(losa(5.5, -1.55, 0.95, 0.10, -0.115, new MeshStandardMaterial({ color: "#0a1526", metalness: 0, roughness: 0.85, envMapIntensity: 0.22 })),
    losa(5.44, -1.5, 0.90, 0.02, -0.165, new MeshStandardMaterial({ color: "#4fc3f7", emissive: "#2a8fc4", emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.4 })));
  return g;
}

// Fondo: 34 días reales del Nasdaq (apertura, máximo, mínimo y cierre, de 0 a 999). Cada golpe lanza una onda de luz por las velas.
const VELAS = [31,120,0,117,142,272,121,255,289,325,162,246,267,332,251,299,310,394,301,369,381,429,376,426,404,462,254,259,368,398,297,388,421,448,352,404,428,492,426,473,481,504,457,496,528,535,480,490,490,500,388,442,341,347,187,252,179,208,123,135,83,169,72,79,83,168,53,91,125,324,121,316,233,364,227,338,347,442,322,414,449,488,297,437,466,489,404,443,408,485,368,442,350,389,261,378,469,553,432,537,598,766,582,761,822,859,760,776,796,830,745,824,933,999,875,889,958,977,838,903,851,899,815,833,846,958,828,952,924,939,849,874,752,808,641,646];
function fondo() {
  const P = []; const C = []; const L = []; const N = []; const I = []; const n = VELAS.length / 4; const ancho = 7.6; const paso = ancho / n;
  const cuadro = (x0, x1, y0, y1, z, c, lado) => {
    const k = P.length / 3; P.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); for (let i = 0; i < 4; i += 1) { C.push(...c); L.push(lado); N.push(0); } I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  const y = (v) => 0.30 + v / 999 * 2.05;
  // Resplandor de cada bando, y la cuadrícula del gráfico.
  const brillo = (x, r, c) => {
    const k = P.length / 3; P.push(x, 1.15, -0.05); C.push(...c); L.push(0); N.push(1);
    for (let i = 0; i <= 40; i += 1) { const a = i / 40 * Math.PI * 2; P.push(x + Math.cos(a) * r, 1.15 + Math.sin(a) * r * 0.62, -0.05); C.push(...c); L.push(0); N.push(0.001); if (i) I.push(k, k + i, k + i + 1); }
  };
  brillo(-1.25, 2.1, [0.08, 0.50, 0.95]); brillo(1.25, 2.1, [0.95, 0.14, 0.22]);
  for (let i = 0; i <= 6; i += 1) cuadro(-ancho / 2, ancho / 2, 0.30 + i * 0.34 - 0.003, 0.30 + i * 0.34 + 0.003, -0.02, [0.16, 0.30, 0.46], 0);
  for (let i = -5; i <= 5; i += 1) cuadro(i * 0.68 - 0.003, i * 0.68 + 0.003, 0.30, 2.34, -0.02, [0.12, 0.23, 0.36], 0);
  for (let i = 0; i < n; i += 1) {
    const [a, max, min, b] = VELAS.slice(i * 4, i * 4 + 4); const x = -ancho / 2 + (i + 0.5) * paso; const sube = b >= a; const c = sube ? [0.03, 0.50, 0.36] : [0.66, 0.10, 0.16]; const l = sube ? 1 : -1;
    cuadro(x - 0.008, x + 0.008, y(min), y(max), 0, c, l);
    const [m, o] = [Math.min(a, b), Math.max(a, b)]; cuadro(x - paso * 0.33, x + paso * 0.33, y(m), Math.max(y(o), y(m) + 0.012), 0.004, c, l);
  }
  const g = new BufferGeometry(); g.setIndex(I); g.setAttribute("position", new BufferAttribute(new Float32Array(P), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(C), 3)); g.setAttribute("lado", new BufferAttribute(new Float32Array(L), 1)); g.setAttribute("halo", new BufferAttribute(new Float32Array(N), 1));
  const u = { uOnda: { value: new Vector3(0, -1, 0) } }; // origen, segundos desde el golpe, quién pega (1 toro, -1 oso)
  const material = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false });
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float lado, halo; varying float vLado, vHalo; varying vec2 vSitio; uniform vec3 uOnda;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vLado = lado; vHalo = halo; vSitio = position.xy; float d = abs(position.x - uOnda.x) - uOnda.y * 5.0;
        if (uOnda.y >= 0.0) transformed.y += abs(lado) * uOnda.z * 0.10 * exp(-d * d * 3.0) * exp(-uOnda.y * 1.6);`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vLado, vHalo; varying vec2 vSitio; uniform vec3 uOnda;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        float d = abs(vSitio.x - uOnda.x) - uOnda.y * 5.0;
        float onda = uOnda.y < 0.0 ? 0.0 : exp(-d * d * 2.2) * exp(-uOnda.y * 1.5) * (vLado * uOnda.z > 0.0 ? 1.0 : 0.10) * abs(vLado);
        float borde = (1.0 - smoothstep(2.2, 3.4, abs(vSitio.x))) * smoothstep(0.25, 0.70, vSitio.y) * (1.0 - smoothstep(2.05, 2.36, vSitio.y));
        diffuseColor.rgb *= 1.0 + onda * 1.4; diffuseColor.a = vHalo > 0.0 ? 0.34 * vHalo * vHalo * (3.0 - 2.0 * vHalo) : borde * ((vLado == 0.0 ? 0.55 : 0.50) + 0.50 * onda);`);
  };
  const malla = new Mesh(g, material); malla.position.z = -2.1; malla.renderOrder = -1;
  return { malla, u };
}

/* ---------- Escena ---------- */

/**
 * Monta la escena en el lienzo. `alFallar` avisa si se pierde el contexto.
 * Devuelve { activar(si), puntero(x, y), foto(ancho, alto), destruir() }.
 */
export async function crearEscena(lienzo, { alFallar = () => {}, movil = false } = {}) {
  const renderer = new WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.debug.checkShaderErrors = false; // evita esperas y avisos del compilador de Windows
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const carpeta = new URL("../models/", import.meta.url);
  let modelos; let tex;
  try {
    tex = await new TextureLoader().loadAsync(new URL("../images/portada/ojo.webp?v=20270101-0863", import.meta.url).href);
    modelos = await Promise.all([
      cargarAnimal(new URL("toro-vivo.bin?v=20270101-0863", carpeta), ["#3f97e0", "#ffffff", "#0b3a52"]),
      cargarAnimal(new URL("oso-vivo.bin?v=20270101-0863", carpeta), ["#d23a48", "#ffffff", "#4a0c06"]),
    ]);
  } catch (error) { renderer.dispose(); throw error; }

  const escena = new Scene(); const camara = new PerspectiveCamera(16, 1, 0.5, 40);
  escena.environment = entorno(renderer, true); escena.environmentIntensity = 0.95;

  const toro = animal(modelos[0], { metal: { metalness: 0.80, roughness: 0.30 }, ojo: "#37d3ff", red: "#4fc3f7", tex, fase: 0 });
  const oso = animal(modelos[1], { metal: { metalness: 0.80, roughness: 0.32 }, ojo: "#ff5a26", red: "#ff6470", tex, fase: 1.7 });
  // Cara a cara y algo girados hacia quien mira.
  const E = 0.80;
  toro.grupo.position.set(-1.30, 0, -0.36); toro.grupo.rotation.y = -0.20; toro.grupo.scale.setScalar(E);
  oso.grupo.position.set(1.62, 0, -0.06); oso.grupo.rotation.y = Math.PI + 0.36; oso.grupo.scale.setScalar(E * 1.04);
  // Los tres golpes del ciclo: la embestida del toro y los dos zarpazos del oso.
  const GOLPES = [
    { t: 2.99, sitio: [0.98, 1.16, 0.24], fuerza: 1, quien: 1 },
    { t: 7.05, sitio: [0.10, 1.12, 0.26], fuerza: 0.75, quien: -1 },
    { t: 7.68, sitio: [-0.32, 1.08, 0.16], fuerza: 1, quien: -1 },
  ];
  const golpe = chispas(tex); const mercado = fondo();
  const luzGolpe = new PointLight("#ffd2a0", 0, 5, 2);
  escena.add(toro.grupo, oso.grupo, base(), golpe.malla, luzGolpe, mercado.malla);

  const sol = new DirectionalLight("#f3f8ff", 3.8); sol.position.set(0.6, 6, 4.4); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { left: -3.6, right: 3.6, top: 3.2, bottom: -2.8, near: 1, far: 13 });
  sol.shadow.mapSize.setScalar(movil ? 1024 : 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.02; sol.shadow.radius = 5;
  const contraToro = new PointLight("#bfe6ff", 20, 9, 2); contraToro.position.set(-2.7, 2.7, -2.2);
  const contraOso = new PointLight("#ffc9a0", 20, 9, 2); contraOso.position.set(2.8, 2.7, -2.2);
  escena.add(sol, contraToro, contraOso, new HemisphereLight("#a9c9ec", "#0a1020", 0.9));

  // Encuadre: caben la base y las dos figuras en cualquier proporción.
  let densidad = Math.min(window.devicePixelRatio || 1, movil ? 1.5 : 1.75); let distancia = 12;
  const encuadrar = (ancho, alto) => {
    camara.aspect = ancho / alto; const v = Math.tan(MathUtils.degToRad(camara.fov / 2));
    distancia = 1.35 + Math.max(2.84 / (v * camara.aspect), 1.26 / v); camara.updateProjectionMatrix();
  };
  const medir = () => {
    const { clientWidth: w, clientHeight: h } = lienzo; if (!w || !h) return;
    renderer.setPixelRatio(densidad); renderer.setSize(w, h, false); encuadrar(w, h);
  };

  const raton = new Vector2(); const suave = new Vector2(); let t = 0;
  const dibujar = () => {
    const x = suave.x; const y = suave.y;
    const c = t % toro.duracion; const g = GOLPES.findLast((q) => c >= q.t); const dt = g ? c - g.t : -1;
    const impacto = g ? g.fuerza * Math.exp(-dt * 7) : 0;
    const temblor = g && dt < 0.5 ? g.fuerza * Math.sin(dt * 70) * 0.018 * Math.exp(-dt * 9) : 0;
    camara.position.set(Math.sin(x * 0.13) * distancia, 0.88 + distancia * (0.10 - y * 0.03) + temblor, Math.cos(x * 0.13) * distancia);
    camara.lookAt(0, 0.88 + temblor, 0);
    const tramo = (a, b, d, e) => MathUtils.smoothstep(c, a, b) * (1 - MathUtils.smoothstep(c, d, e));
    for (const a of [toro, oso]) { a.posar(t); a.u.uT.value = t; a.u.uGolpe.value = impacto; }
    toro.u.uFuria.value = tramo(1.7, 2.3, 3.1, 3.7); oso.u.uFuria.value = tramo(5.6, 6.1, 7.8, 8.5);
    if (g) { golpe.malla.position.set(...g.sitio); luzGolpe.position.set(g.sitio[0], g.sitio[1] + 0.1, g.sitio[2] + 0.5); mercado.u.uOnda.value.set(g.sitio[0], dt, g.quien); } else mercado.u.uOnda.value.y = -1;
    golpe.mover(dt); luzGolpe.intensity = impacto * 9;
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
    dibujar();
  };

  const observador = new ResizeObserver(() => { medir(); dibujar(); });
  const perdido = (e) => { e.preventDefault(); api.activar(false); alFallar(); };
  lienzo.addEventListener("webglcontextlost", perdido);

  const api = {
    activar(si) {
      if (si === activa) return; activa = si;
      if (si) { previo = performance.now(); medidos = 0; lentos = 0; cuadro = requestAnimationFrame(bucle); } else cancelAnimationFrame(cuadro);
    },
    puntero(x, y) { raton.set(x, y); },
    // Imagen fija, para generar la reserva sin 3D.
    foto(ancho, alto, instante = 2.93) {
      renderer.setPixelRatio(1); renderer.setSize(ancho, alto, false); encuadrar(ancho, alto); t = instante; dibujar();
    },
    destruir() { api.activar(false); observador.disconnect(); lienzo.removeEventListener("webglcontextlost", perdido); renderer.dispose(); },
  };

  medir();
  await renderer.compileAsync(escena, camara);
  dibujar(); observador.observe(lienzo);
  return api;
}
