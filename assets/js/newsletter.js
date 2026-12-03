// Newsletter de artículos: formulario al final de cada artículo y de la lista,
// y la página /newsletter/ que confirma el alta o tramita la baja.
const local = ["localhost", "127.0.0.1"].includes(location.hostname);
const API = local ? "http://127.0.0.1:8787" : "https://api.quantpowerbuilder.com";

async function llamar(ruta, cuerpo) {
  const r = await fetch(API + ruta, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(12000),
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok || !datos.ok) throw new Error(datos.mensaje || "No se ha podido completar. Inténtalo más tarde.");
  return datos;
}

function plantilla(origen) {
  const id = "nl-" + Math.random().toString(36).slice(2, 8);
  const caja = document.createElement("section");
  caja.className = "newsletter-box";
  caja.setAttribute("aria-labelledby", id + "-t");
  caja.innerHTML = `
    <div class="newsletter-copy">
      <span class="eyebrow">Newsletter</span>
      <h2 id="${id}-t">Recibe cada artículo nuevo en tu correo</h2>
      <p>Guías prácticas e investigación con datos reales, cuando se publican. Sin publicidad y con baja en un clic.</p>
    </div>
    <form class="newsletter-form" novalidate>
      <label class="visually-hidden" for="${id}-e">Correo electrónico</label>
      <div class="newsletter-row">
        <input id="${id}-e" type="email" name="email" autocomplete="email" placeholder="tu@correo.com" required maxlength="254">
        <button class="button button-primary" type="submit">Suscribirme</button>
      </div>
      <label class="newsletter-consent">
        <input type="checkbox" name="consentimiento" required>
        <span>Acepto recibir por correo los artículos nuevos de QuantPower Builder. Puedo darme de baja cuando quiera.
        Más información en la <a href="/privacidad/#newsletter">política de privacidad</a>.</span>
      </label>
      <p class="newsletter-msg" role="status" aria-live="polite"></p>
    </form>`;
  const form = caja.querySelector("form");
  const msg = caja.querySelector(".newsletter-msg");
  const boton = caja.querySelector("button");
  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const email = form.email.value.trim();
    msg.className = "newsletter-msg";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) {
      msg.textContent = "Introduce un correo electrónico válido.";
      msg.classList.add("is-error");
      return form.email.focus();
    }
    if (!form.consentimiento.checked) {
      msg.textContent = "Marca la casilla para aceptar recibir la newsletter.";
      msg.classList.add("is-error");
      return;
    }
    boton.disabled = true;
    msg.textContent = "Enviando…";
    try {
      const r = await llamar("/api/newsletter/alta", { email, consentimiento: true, origen });
      msg.textContent = r.mensaje;
      msg.classList.add("is-ok");
      form.reset();
    } catch (e) {
      msg.textContent = e.name === "TimeoutError" || e instanceof TypeError
        ? "No hemos podido conectar con el servidor. Inténtalo de nuevo en unos minutos."
        : e.message;
      msg.classList.add("is-error");
    } finally {
      boton.disabled = false;
    }
  });
  return caja;
}

export function initNewsletter() {
  const pagina = location.pathname.replace(/\/index\.html$/, "/");
  const finArticulo = document.querySelector(".article .article-end");
  if (finArticulo) {
    finArticulo.before(plantilla("articulo:" + pagina.split("/").filter(Boolean).pop()));
    return;
  }
  const lista = document.querySelector(".articles-main .article-list");
  if (lista) lista.after(plantilla("articulos"));
}

export async function initPaginaNewsletter() {
  const estado = document.getElementById("nl-estado");
  if (!estado) return;
  const titulo = document.getElementById("nl-titulo");
  const accion = document.getElementById("nl-accion");
  const params = new URLSearchParams(location.hash.slice(1));
  history.replaceState(null, "", location.pathname);      // el token no queda en el historial
  const mostrar = (t, texto, tono) => {
    titulo.textContent = t;
    estado.textContent = texto;
    estado.className = "newsletter-msg " + (tono || "");
  };
  if (params.get("confirmar")) {
    mostrar("Confirmando tu suscripción…", "Un momento.");
    try {
      const r = await llamar("/api/newsletter/confirmar", { token: params.get("confirmar") });
      mostrar("Suscripción confirmada", r.mensaje, "is-ok");
    } catch (e) {
      mostrar("No se ha podido confirmar", e.message + " Puedes volver a suscribirte desde cualquier artículo.", "is-error");
    }
  } else if (params.get("baja")) {
    const codigo = params.get("baja");
    mostrar("¿Quieres dejar de recibir los artículos?", "Pulsa el botón para darte de baja de la newsletter.");
    accion.hidden = false;
    accion.addEventListener("click", async () => {
      accion.disabled = true;
      try {
        const r = await llamar("/api/newsletter/baja", { codigo });
        mostrar("Baja completada", r.mensaje, "is-ok");
        accion.hidden = true;
      } catch (e) {
        mostrar("No se ha podido completar la baja", e.message, "is-error");
        accion.disabled = false;
      }
    });
  }
}
