// Número de versión en 3D: cara oscura y canto de luz azul, con letras propias.
// Lee el texto del enlace, así que una versión nueva no exige tocar este archivo.
import {
  ACESFilmicToneMapping, Color, DirectionalLight, ExtrudeGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, Path,
  PerspectiveCamera, PointLight, Scene, Shape, Vector2, WebGLRenderer,
} from "./vendor/three/three.module.min.js";
import { entorno } from "./portada-3d.js?v=20261231-0862";

// Trazos rectos en una caja de 1 × 1,5; las esquinas se achaflanan después.
const G = 0.27; const D = 1 - G; const T = 1.5 - G; const B = 0.75 - G / 2; const A = 0.75 + G / 2;
const marco = [[0, 0], [1, 0], [1, 1.5], [0, 1.5]];
const hueco = (y0, y1) => [[G, y0], [D, y0], [D, y1], [G, y1]];
const TIPOS = {
  0: [marco, hueco(G, T)],
  1: [[[0.36, 0], [0.70, 0], [0.70, 1.5], [0.42, 1.5], [0.06, 1.20], [0.06, 0.88], [0.36, 1.08]]],
  2: [[[0, 0], [1, 0], [1, G], [G, G], [G, B], [1, B], [1, 1.5], [0, 1.5], [0, T], [D, T], [D, A], [0, A]]],
  3: [[[0, 0], [1, 0], [1, 0.66], [0.92, 0.75], [1, 0.84], [1, 1.5], [0, 1.5], [0, T], [D, T], [D, A], [0.22, A], [0.22, B], [D, B], [D, G], [0, G]]],
  4: [[[D, 0], [1, 0], [1, 1.5], [D, 1.5], [D, A], [G, A], [G, 1.5], [0, 1.5], [0, B], [D, B]]],
  5: [[[0, 0], [1, 0], [1, A], [G, A], [G, T], [1, T], [1, 1.5], [0, 1.5], [0, B], [D, B], [D, G], [0, G]]],
  6: [[[0, 0], [1, 0], [1, A], [G, A], [G, T], [1, T], [1, 1.5], [0, 1.5]], hueco(G, B)],
  7: [[[0.34, 0], [0.70, 0], [1, 1.02], [1, 1.5], [0, 1.5], [0, T], [0.65, T], [0.65, 1.02]]],
  8: [[[0, 0], [1, 0], [1, 0.66], [0.92, 0.75], [1, 0.84], [1, 1.5], [0, 1.5], [0, 0.84], [0.08, 0.75], [0, 0.66]], hueco(G, B), hueco(A, T)],
  9: [[[0, 0], [1, 0], [1, 1.5], [0, 1.5], [0, B], [D, B], [D, G], [0, G]], hueco(A, T)],
  v: [[[0.35, 0], [0.75, 0], [1.10, 1.12], [0.74, 1.12], [0.55, 0.46], [0.36, 1.12], [0, 1.12]]],
  ".": [[[0, 0], [0.32, 0], [0.32, 0.32], [0, 0.32]]],
};

const achaflanar = (pts, corte) => pts.flatMap((p, i) => {
  const lados = [pts[(i + pts.length - 1) % pts.length], pts[(i + 1) % pts.length]];
  return lados.map((q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const k = Math.min(corte, l * 0.34) / l; return new Vector2(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k); });
});

/** Dibuja `texto` («v0.8.3») en el lienzo. Devuelve { activar(si), puntero(x, y), destruir() } o null si falta algún signo. */
export function crearVersion(lienzo, texto, alFallar = () => {}) {
  const signos = [...texto.trim()];
  if (!signos.length || signos.some((c) => !TIPOS[c])) return null;
  const renderer = new WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true });
  renderer.debug.checkShaderErrors = false; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const escena = new Scene(); escena.environment = entorno(renderer);
  const cara = new MeshStandardMaterial({ color: "#16233d", metalness: 0.50, roughness: 0.50, flatShading: true });
  const canto = new MeshStandardMaterial({ color: "#4fc3f7", emissive: "#2aa7ea", emissiveIntensity: 1.1, metalness: 0.55, roughness: 0.34, flatShading: true });
  const letras = new Group(); let x = 0;
  for (const c of signos) {
    const [fuera, ...dentro] = TIPOS[c]; const forma = new Shape(achaflanar(fuera, 0.15));
    forma.holes = dentro.map((h) => new Path(achaflanar(h, 0.09)));
    const g = new ExtrudeGeometry(forma, { depth: 0.40, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.05, bevelSegments: 1 });
    const m = new Mesh(g, [cara, canto]); m.position.x = x; letras.add(m);
    x += Math.max(...fuera.map((p) => p[0])) + 0.17;
  }
  const ancho = x - 0.17;
  for (const m of letras.children) { m.position.x -= ancho / 2; m.position.y = -0.75; m.position.z = -0.2; }
  const luz = new DirectionalLight("#ffffff", 3.4); luz.position.set(-2.4, 2.6, 5);
  const brillo = new PointLight(new Color("#4fc3f7"), 16, 9, 2);
  escena.add(letras, luz, brillo);

  const camara = new PerspectiveCamera(20, 1, 0.5, 60);
  const medir = () => {
    const { clientWidth: w, clientHeight: h } = lienzo; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    camara.aspect = w / h; const v = Math.tan(MathUtils.degToRad(10));
    camara.position.z = 0.4 + Math.max((ancho / 2 + 0.24) / (v * camara.aspect), 0.98 / v); camara.updateProjectionMatrix();
  };
  let t = 0; let previo = 0; let cuadro = 0; let activa = false; const meta = new Vector2(); const suave = new Vector2();
  const dibujar = () => {
    letras.rotation.set(0.10 - suave.y * 0.10 + Math.sin(t * 0.7) * 0.02, -0.30 + suave.x * 0.20 + Math.sin(t * 0.5) * 0.06, 0);
    brillo.position.set(Math.sin(t * 0.55) * ancho * 0.7, 0.9, 1.7);
    renderer.render(escena, camara);
  };
  const bucle = (ahora) => {
    if (!activa) return; cuadro = requestAnimationFrame(bucle);
    const paso = Math.min((ahora - previo) / 1000, 0.1); if (paso < 0.015) return; // hasta 60 por segundo
    previo = ahora; t += paso; suave.lerp(meta, 1 - Math.exp(-paso * 3)); dibujar();
  };
  const observador = new ResizeObserver(() => { medir(); dibujar(); }); observador.observe(lienzo);
  const perdido = (e) => { e.preventDefault(); api.destruir(); alFallar(); };
  lienzo.addEventListener("webglcontextlost", perdido);
  const api = {
    activar(si) { if (si === activa) return; activa = si; if (si) { previo = performance.now(); cuadro = requestAnimationFrame(bucle); } else cancelAnimationFrame(cuadro); },
    puntero(px, py) { meta.set(px, py); },
    destruir() { api.activar(false); observador.disconnect(); lienzo.removeEventListener("webglcontextlost", perdido); renderer.dispose(); },
  };
  medir(); dibujar();
  return api;
}
