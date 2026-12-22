// Escena 3D de la portada: toro y oso de bronce frente a frente sobre una base fina.
// Se carga en diferido desde portada.js; sin ella la portada muestra la imagen fija.
import {
  ACESFilmicToneMapping, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, ExtrudeGeometry, Group,
  HemisphereLight, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, PointLight, Scene, Shape, Vector2, Vector3, WebGLRenderer,
} from "./vendor/three/three.module.min.js";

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
  panel([0, 2, -8], 12, 2, "#4fc3f7", 3);
  const g = new PMREMGenerator(renderer); const t = g.fromScene(e, 0.025).texture; g.dispose();
  return t;
}

// Base de una pieza, con las esquinas redondeadas y un filete de bronce debajo.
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
  g.add(losa(5.5, -1.55, 0.95, 0.10, -0.115, new MeshStandardMaterial({ color: "#0c182c", metalness: 0, roughness: 0.9, envMapIntensity: 0.25 })),
    losa(5.44, -1.5, 0.90, 0.02, -0.165, new MeshStandardMaterial({ color: "#c08a48", metalness: 0.9, roughness: 0.32 })));
  return g;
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
  let modelos;
  try {
    modelos = await Promise.all([
      cargarModelo(new URL("toro.bin", carpeta), ["#b07a3e", "#e9cf9f", "#062a1c", "#4a2f1c"]),
      cargarModelo(new URL("oso.bin", carpeta), ["#96755c", "#f0e0c6", "#300805", "#2a1c17"]),
    ]);
  } catch (error) { renderer.dispose(); throw error; }

  const escena = new Scene(); const camara = new PerspectiveCamera(16, 1, 0.5, 40);
  escena.environment = entorno(renderer); escena.environmentIntensity = 0.95;

  const toro = animal(modelos[0], { bronce: { metalness: 0.88, roughness: 0.34 }, ojo: "#12e07c", pecho: [0.1, 1.05, 0], cuello: [0.85, 1.28, 0], extra: [0, 0, 0.05], ritmo: 1.9, fase: 0 });
  const oso = animal(modelos[1], { bronce: { metalness: 0.86, roughness: 0.38 }, ojo: "#ff3a1c", pecho: [0.2, 1.05, 0], cuello: [0.80, 1.34, 0], extra: [0.010, 0.030, 0], ritmo: 1.1, fase: 1.7 });
  // Cara a cara y girados hacia quien mira, para que se lean las dos cabezas.
  toro.grupo.position.set(-1.50, 0, -0.44); toro.grupo.rotation.y = -0.60; toro.grupo.scale.setScalar(1.02);
  oso.grupo.position.set(1.66, 0, -0.52); oso.grupo.rotation.y = Math.PI + 0.74; oso.grupo.scale.setScalar(1.13);
  escena.add(toro.grupo, oso.grupo, base());

  const sol = new DirectionalLight("#fff0d8", 2.9); sol.position.set(0.6, 6, 4.4); sol.castShadow = true;
  Object.assign(sol.shadow.camera, { left: -3.6, right: 3.6, top: 3.2, bottom: -2.8, near: 1, far: 13 });
  sol.shadow.mapSize.setScalar(movil ? 1024 : 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.02; sol.shadow.radius = 5;
  const contraToro = new PointLight("#bfe6ff", 20, 9, 2); contraToro.position.set(-2.7, 2.7, -2.2);
  const contraOso = new PointLight("#ffc9a0", 20, 9, 2); contraOso.position.set(2.8, 2.7, -2.2);
  escena.add(sol, contraToro, contraOso, new HemisphereLight("#a9c9ec", "#0a1020", 0.55));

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
    camara.position.set(Math.sin(x * 0.13) * distancia, 0.88 + distancia * (0.13 - y * 0.03), Math.cos(x * 0.13) * distancia);
    camara.lookAt(0, 0.88, 0);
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
    foto(ancho, alto) {
      renderer.setPixelRatio(1); renderer.setSize(ancho, alto, false); encuadrar(ancho, alto); t = 5; dibujar();
    },
    destruir() { api.activar(false); observador.disconnect(); lienzo.removeEventListener("webglcontextlost", perdido); renderer.dispose(); },
  };

  medir();
  renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
  await renderer.compileAsync(escena, camara);
  dibujar(); observador.observe(lienzo);
  return api;
}
