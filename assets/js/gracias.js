// Agradecimiento por la apertura y oferta de lanzamiento. Los días y los precios los da el servidor
// de licencias: si no confirma que la oferta está en marcha, aquí no se anuncia nada.
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const API = local ? "http://127.0.0.1:8787" : "https://api.quantpowerbuilder.com";
const ID = "lanzamiento_2027"; const CLAVE = "qp-gracias";
const PERIODOS = [["mensual", "Mensual"], ["trimestral", "Trimestral"], ["anual", "Anual"]];
const VIDEO = (n) => new URL(`../images/gracias/${n}`, import.meta.url).href;

const dolares = (v) => `${Number.isInteger(v) ? v : v.toFixed(2).replace(".", ",")} $`;
const nodo = (etiqueta, clase, texto) => { const n = document.createElement(etiqueta); if (clase) n.className = clase; if (texto != null) n.textContent = texto; return n; };

function valida(d) {
  if (d?.activa !== true || d.id !== ID || typeof d.fin_texto !== "string") return null;
  const bien = PERIODOS.every(([p]) => d.dias?.[p]?.base > 0 && d.dias[p].extra > 0 && d.precios?.[p]?.ahora > 0 && d.precios[p].antes > d.precios[p].ahora);
  return bien ? d : null;
}

function escena() {
  const caja = nodo("div", "gracias-escena");
  const foto = nodo("img"); foto.src = VIDEO("puertas.webp"); foto.alt = ""; foto.width = 660; foto.height = 918; caja.append(foto);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    // La entrada se ve una vez; al acabar sigue el reposo, en bucle y ya cargado.
    const [entrada, bucle] = ["puertas-entrada.mp4", "puertas-bucle.mp4"].map((n) => {
      const v = nodo("video"); Object.assign(v, { src: VIDEO(n), muted: true, playsInline: true, preload: "auto" }); v.setAttribute("aria-hidden", "true"); return v;
    });
    bucle.loop = true;
    entrada.addEventListener("ended", () => { bucle.play().catch(() => {}); bucle.classList.add("se-ve"); });
    entrada.addEventListener("playing", () => entrada.classList.add("se-ve"));
    caja.append(entrada, bucle); caja.arrancar = () => entrada.play().catch(() => {});
  }
  const marca = nodo("div", "gracias-marca"); const logo = nodo("img"); logo.src = new URL("../images/logo-corporativo.png", import.meta.url).href; logo.alt = ""; logo.width = 54; logo.height = 54;
  const nombre = nodo("span", "", "QuantPower "); nombre.append(nodo("b", "", "Systems")); marca.append(logo, nombre); caja.append(marca);
  return caja;
}

function mensaje(d) {
  const dlg = nodo("dialog", "gracias"); dlg.setAttribute("aria-labelledby", "gracias-titulo");
  const cuerpo = nodo("div", "gracias-texto"); const h = nodo("h2", "", "Gracias. "); h.id = "gracias-titulo"; h.append(nodo("span", "", "Las puertas están abiertas."));
  cuerpo.append(h, nodo("p", "", "QuantPower Builder abre sus puertas con su primera versión estable, lista para trabajar cada día. Ha llegado hasta aquí gracias a quienes la habéis probado, habéis avisado de los fallos y habéis pedido mejoras."),
    nodo("p", "gracias-oferta", "Para celebrarlo: hasta un 50 % más de tiempo, a mitad de precio"));
  const lista = nodo("ul", "gracias-planes");
  for (const [p, nombre] of PERIODOS) {
    const { base, extra } = d.dias[p]; const { ahora, antes } = d.precios[p]; const li = nodo("li");
    const dias = nodo("span", "", `${base} días → `); dias.append(nodo("b", "gracias-dias", `${base + extra} días`));
    const precio = nodo("span", "gracias-precio"); precio.append(nodo("span", "gracias-oculto", "Antes "), nodo("s", "", dolares(antes)), nodo("span", "gracias-oculto", ", ahora "), nodo("b", "", dolares(ahora)));
    li.append(nodo("strong", "", nombre), dias, precio); lista.append(li);
  }
  cuerpo.append(lista, nodo("p", "gracias-nota", `Hasta el ${d.fin_texto}. Precios del plan Pro en dólares. Los días extra se suman una vez, al comprar o ampliar. El pago único también está al 50 %.`));
  const botones = nodo("div", "gracias-botones"); const ver = nodo("a", "button button-primary", "Ver los planes"); ver.href = "#precios"; const seguir = nodo("button", "button button-secondary", "Seguir en la web"); seguir.type = "button";
  const cerrar = nodo("button", "gracias-cerrar", "✕"); cerrar.type = "button"; cerrar.setAttribute("aria-label", "Cerrar");
  botones.append(ver, seguir); cuerpo.append(botones); const dibujo = escena(); dlg.append(dibujo, cuerpo, cerrar);
  for (const b of [ver, seguir, cerrar]) b.addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", () => { document.documentElement.classList.remove("con-gracias"); dlg.remove(); });
  document.body.append(dlg); document.documentElement.classList.add("con-gracias"); dlg.showModal(); cerrar.focus({ preventScroll: true }); dlg.scrollTop = 0; dibujo.arrancar?.();
}

// En Tarifas: la fecha de fin y los días que incluye cada compra, según el periodo elegido.
function tarifas(d) {
  const zona = document.querySelector("#precios"); if (!zona) return;
  const aviso = zona.querySelector(".pricing-welcome"); if (aviso) aviso.textContent = `Oferta de lanzamiento hasta el ${d.fin_texto}: 50 % de descuento, ya aplicado, y días de regalo`;
  const tarjeta = [...zona.querySelectorAll("[data-pricing-card]")].find((c) => c.querySelector("[data-pricing-cta]")); if (!tarjeta) return;
  const linea = nodo("p", "pricing-regalo"); linea.setAttribute("aria-live", "polite"); tarjeta.querySelector(".plan-precio").append(linea);
  const pintar = () => {
    const p = zona.querySelector('[data-pricing-period][aria-pressed="true"]')?.dataset.pricingPeriod; const r = d.dias[p]; linea.hidden = !r;
    if (r) linea.replaceChildren(nodo("b", "", `${r.base + r.extra} días`), ` en tu primera compra: ${r.base} + ${r.extra} de regalo`);
  };
  zona.querySelectorAll("[data-pricing-period]").forEach((b) => b.addEventListener("click", () => queueMicrotask(pintar))); pintar();
}

const visto = () => { try { return localStorage.getItem(CLAVE) === ID; } catch { return false; } };
try {
  const r = await fetch(`${API}/api/oferta`, { signal: AbortSignal.timeout(6000), credentials: "omit" });
  const d = r.ok ? valida(await r.json()) : null;
  if (d) {
    tarifas(d);
    // Una vez por visitante, y nunca encima de quien llega directo a una sección.
    if (!visto() && !location.hash && "showModal" in HTMLDialogElement.prototype) {
      await new Promise((ok) => setTimeout(ok, 900)); try { localStorage.setItem(CLAVE, ID); } catch { /* sin almacenamiento */ } mensaje(d);
    }
  }
} catch { /* sin servidor no hay anuncio */ }
