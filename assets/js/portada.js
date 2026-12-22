import { wireTabs, selectButtons } from "./ui.js";

// Primera pantalla: pestañas de funciones y carga en diferido de la escena 3D.
// Sin WebGL, con movimiento reducido o con ahorro de datos se queda la imagen fija.
const TURNO = 7000;
const caja = document.getElementById("portada-escena");
const funciones = document.getElementById("portada-funciones");
// Se comprueba antes de descargar nada; sin aceleración real no compensa el 3D.
const hayWebGL = () => {
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return Boolean(gl);
};
const reducido = window.matchMedia("(prefers-reduced-motion: reduce)");

if (caja && funciones) {
  const lienzo = caja.querySelector("canvas");
  const reserva = caja.querySelector("img");
  const pausa = caja.querySelector(".escena-pausa");
  const cajaVersion = document.querySelector(".version-3d");
  let version = null;
  const pestanas = [...funciones.querySelectorAll("[data-funcion]")];
  let escena = null; let cargando = false; let fallida = false;
  let actual = 0; let visible = false; let pausada = false;
  let turnos = true; let encima = false; let reloj = 0;

  const imagenFija = () => {
    const nombre = pestanas[actual].dataset.funcion;
    if (reserva.dataset.funcion === nombre || (!actual && !reserva.dataset.funcion)) return;
    reserva.dataset.funcion = nombre;
    reserva.srcset = `./assets/images/portada/${nombre}-660.webp 660w, ./assets/images/portada/${nombre}.webp 1320w`;
    reserva.src = `./assets/images/portada/${nombre}.webp`;
  };
  const mostrar = (i) => {
    actual = i;
    selectButtons(pestanas, pestanas[i], "aria-selected");
    for (const [n, p] of pestanas.entries()) document.getElementById(p.getAttribute("aria-controls")).classList.toggle("is-activa", n === i);
    if (escena) escena.modo(i); else if (!cargando) imagenFija();
  };

  // Las funciones pasan solas hasta que alguien elige una.
  const programar = () => {
    clearTimeout(reloj);
    const gira = Boolean(escena) && turnos && visible && !pausada && !encima && !document.hidden;
    funciones.classList.toggle("is-rotando", gira);
    if (gira) reloj = setTimeout(() => { mostrar((actual + 1) % pestanas.length); programar(); }, TURNO);
  };
  const ajustar = () => {
    const mover = visible && !pausada && !document.hidden && !reducido.matches;
    if (escena) escena.activar(mover);
    if (version) version.activar(mover);
    programar();
  };
  const quitarVersion = () => { version = null; cajaVersion.classList.remove("is-viva"); };
  const volverAImagen = () => {
    if (version) { version.destruir(); quitarVersion(); }
    if (escena) escena.destruir();
    escena = null; fallida = true; caja.classList.remove("is-viva"); pausa.hidden = true; imagenFija(); ajustar();
  };

  const cargar = async () => {
    if (escena || cargando || fallida || reducido.matches || navigator.connection?.saveData) return;
    if (!hayWebGL()) { fallida = true; return; }
    cargando = true;
    try {
      const { crearEscena } = await import("./portada-3d.js");
      escena = await crearEscena(lienzo, { alFallar: volverAImagen, movil: window.matchMedia("(max-width: 760px)").matches });
      escena.modo(actual);
      caja.classList.add("is-viva"); pausa.hidden = false;
      const { crearVersion } = await import("./version-3d.js");
      version = crearVersion(cajaVersion.querySelector("canvas"), cajaVersion.querySelector("strong").textContent, quitarVersion);
      if (version) cajaVersion.classList.add("is-viva");
    } catch {
      fallida = true; // sin WebGL o sin red: la imagen fija ya está puesta
    }
    cargando = false;
    if (!escena) imagenFija();
    ajustar();
  };
  const cuandoHayaHueco = () => {
    const pedir = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    pedir(() => { if (visible) cargar(); }, { timeout: 1500 });
  };

  funciones.style.setProperty("--turno", `${TURNO}ms`);
  wireTabs(pestanas, (boton) => { turnos = false; mostrar(pestanas.indexOf(boton)); programar(); });
  for (const [evento, valor] of [["pointerenter", true], ["pointerleave", false], ["focusin", true], ["focusout", false]]) {
    funciones.addEventListener(evento, () => { encima = valor; programar(); });
  }
  pausa.addEventListener("click", () => {
    pausada = !pausada;
    const texto = pausada ? "Reanudar la animación" : "Pausar la animación";
    pausa.setAttribute("aria-label", texto); pausa.title = texto;
    pausa.querySelector("use").setAttribute("href", pausada ? "#i-play" : "#i-pause");
    ajustar();
  });
  document.getElementById("inicio").addEventListener("pointermove", (e) => {
    if (!escena || e.pointerType === "touch") return;
    const r = caja.getBoundingClientRect(); const limite = (v) => Math.max(-1, Math.min(1, v));
    if (version) version.puntero(limite(e.clientX / window.innerWidth * 2 - 1), limite(e.clientY / window.innerHeight * 2 - 1));
    escena.puntero(limite((e.clientX - r.left - r.width / 2) / (r.width * 0.7)), limite((e.clientY - r.top - r.height / 2) / (r.height * 0.7)));
  }, { passive: true });
  document.addEventListener("visibilitychange", ajustar);
  reducido.addEventListener("change", () => {
    if (reducido.matches) { if (escena) volverAImagen(); } else { fallida = false; cargar(); }
  });

  new IntersectionObserver((entradas) => {
    visible = entradas.at(-1).isIntersecting; ajustar();
    if (visible && !escena) { if (document.readyState === "complete") cuandoHayaHueco(); else window.addEventListener("load", cuandoHayaHueco, { once: true }); }
  }).observe(caja);
}
