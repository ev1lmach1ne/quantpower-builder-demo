// Pasarela de los últimos artículos bajo la barra superior de la portada.
// Lee content/articulos.json (lo genera el despliegue) y rota cada 6 s.
const MAX = 5;
const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const fecha = (iso) => { const [a, m, d] = iso.split("-").map(Number); return `${d} ${meses[m - 1]} ${a}`; };
// «Nuevo» en el último artículo durante los 7 días siguientes a su publicación.
const DIAS_NUEVO = 7;
const esNuevo = (iso) => { const [a, m, d] = iso.split("-").map(Number); return (Date.now() - Date.UTC(a, m - 1, d)) / 864e5 < DIAS_NUEVO; };

export async function initPasarela() {
  const vista = document.getElementById("pasarela-vista");
  if (!vista) return;
  let articulos;
  try {
    const r = await fetch(new URL("../../content/articulos.json", import.meta.url), { signal: AbortSignal.timeout(8000) });
    articulos = (await r.json()).articulos.slice(0, MAX);
  } catch { return; }           // se queda el artículo escrito en el HTML
  if (!articulos?.length) return;
  vista.replaceChildren(...articulos.map((a, i) => {
    const el = document.createElement("a");
    const nuevo = i === 0 && esNuevo(a.fecha);
    el.className = "pasarela-slide" + (i === 0 ? " is-activa" : "") + (nuevo ? " is-nuevo" : "");
    el.href = `./articulos/${a.slug}/`;
    el.setAttribute("aria-hidden", String(i !== 0));
    el.tabIndex = i === 0 ? 0 : -1;
    el.innerHTML = (nuevo ? `<span class="pasarela-nuevo">Nuevo</span>` : "") + `<time datetime="${a.fecha}">${fecha(a.fecha)}</time><strong></strong>`
      + `<span class="pasarela-leer">Leer <svg class="icon"><use href="#i-arrow"/></svg></span>`;
    el.querySelector("strong").textContent = a.titulo;
    el.title = a.resumen;
    return el;
  }));
  if (articulos.length < 2) return;
  const slides = [...vista.children];
  const controles = document.getElementById("pasarela-controles");
  const puntos = document.getElementById("pasarela-puntos");
  puntos.replaceChildren(...slides.map((_, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "pasarela-punto";
    b.setAttribute("aria-label", `Artículo ${i + 1} de ${slides.length}`);
    b.addEventListener("click", () => { ir(i); reiniciar(); });
    return b;
  }));
  controles.hidden = false;
  let actual = 0, timer = null, pausa = false;
  function ir(i) {
    actual = (i + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle("is-activa", k === actual);
      s.setAttribute("aria-hidden", String(k !== actual));
      s.tabIndex = k === actual ? 0 : -1;
    });
    [...puntos.children].forEach((p, k) => p.setAttribute("aria-current", String(k === actual)));
  }
  const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function reiniciar() {
    clearInterval(timer);
    if (!reducido) timer = setInterval(() => { if (!pausa && !document.hidden) ir(actual + 1); }, 6000);
  }
  controles.querySelectorAll(".pasarela-btn").forEach((b) =>
    b.addEventListener("click", () => { ir(actual + Number(b.dataset.dir)); reiniciar(); }));
  const caja = vista.closest(".articulos-pasarela");
  caja.addEventListener("mouseenter", () => (pausa = true));
  caja.addEventListener("mouseleave", () => (pausa = false));
  caja.addEventListener("focusin", () => (pausa = true));
  caja.addEventListener("focusout", () => (pausa = false));
  ir(0);
  reiniciar();
}
