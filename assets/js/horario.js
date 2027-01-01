/* Línea sobre la pasarela: cuándo salen los artículos, en la hora del visitante y con su bandera.
   El país se deduce de la zona horaria del navegador; no se consulta ningún servicio. */

// Miércoles y domingos a las 10:00 de España.
const DIAS = [3, 0];
const HORA = 10;
const ORIGEN = "Europe/Madrid";

const ZONAS = {
  ES: "Europe/Madrid Atlantic/Canary Africa/Ceuta",
  MX: "America/Mexico_City America/Cancun America/Merida America/Monterrey America/Matamoros America/Chihuahua America/Ciudad_Juarez America/Ojinaga America/Mazatlan America/Bahia_Banderas America/Hermosillo America/Tijuana",
  AR: "America/Argentina/ America/Buenos_Aires America/Cordoba America/Mendoza",
  CO: "America/Bogota", CL: "America/Santiago America/Punta_Arenas Pacific/Easter", PE: "America/Lima",
  VE: "America/Caracas", EC: "America/Guayaquil Pacific/Galapagos", UY: "America/Montevideo",
  PY: "America/Asuncion", BO: "America/La_Paz", CR: "America/Costa_Rica", PA: "America/Panama",
  DO: "America/Santo_Domingo", GT: "America/Guatemala", HN: "America/Tegucigalpa", SV: "America/El_Salvador",
  NI: "America/Managua", CU: "America/Havana", PR: "America/Puerto_Rico",
  US: "America/New_York America/Chicago America/Denver America/Phoenix America/Los_Angeles America/Anchorage America/Detroit America/Indiana/ Pacific/Honolulu",
  CA: "America/Toronto America/Vancouver America/Edmonton America/Winnipeg America/Halifax America/St_Johns",
  BR: "America/Sao_Paulo America/Bahia America/Fortaleza America/Recife America/Manaus America/Belem",
  GB: "Europe/London", PT: "Europe/Lisbon Atlantic/Azores Atlantic/Madeira", FR: "Europe/Paris",
  DE: "Europe/Berlin", IT: "Europe/Rome", NL: "Europe/Amsterdam", BE: "Europe/Brussels",
  CH: "Europe/Zurich", IE: "Europe/Dublin", AD: "Europe/Andorra", GQ: "Africa/Malabo"
};

const NOMBRES = { ES: "España", MX: "México", AR: "Argentina", CO: "Colombia", CL: "Chile", PE: "Perú",
  VE: "Venezuela", EC: "Ecuador", UY: "Uruguay", PY: "Paraguay", BO: "Bolivia", CR: "Costa Rica", PA: "Panamá",
  DO: "República Dominicana", GT: "Guatemala", HN: "Honduras", SV: "El Salvador", NI: "Nicaragua", CU: "Cuba",
  PR: "Puerto Rico", US: "Estados Unidos", CA: "Canadá", BR: "Brasil", GB: "Reino Unido", PT: "Portugal",
  FR: "Francia", DE: "Alemania", IT: "Italia", NL: "Países Bajos", BE: "Bélgica", CH: "Suiza", IE: "Irlanda",
  AD: "Andorra", GQ: "Guinea Ecuatorial" };

// Banderas simplificadas en SVG (lienzo 30×20), porque Windows no dibuja las banderas emoji.
const r = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
const c = (x, y, rad, col) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${col}"/>`;
const p = (d, col) => `<path d="${d}" fill="${col}"/>`;
const horizontales = (...f) => { let y = 0; const t = f.reduce((s, x) => s + (x[1] || 1), 0);
  return f.map(([col, n = 1]) => { const h = 20 * n / t; const s = r(0, y, 30, h + .05, col); y += h; return s; }).join(""); };
const verticales = (...f) => f.map((col, i) => r(i * 30 / f.length, 0, 30 / f.length + .05, 20, col)).join("");
const estrella = (x, y, k, col) => p(`M${x} ${y - k}l${.224 * k} ${.69 * k}h${.727 * k}l${-.588 * k} ${.427 * k}l${.225 * k} ${.69 * k}l${-.588 * k} ${-.427 * k}l${-.588 * k} ${.427 * k}l${.225 * k} ${-.69 * k}l${-.588 * k} ${-.427 * k}h${.727 * k}z`, col);

const BANDERAS = {
  ES: horizontales(["#aa151b"], ["#f1bf00", 2], ["#aa151b"]) + r(7, 7.5, 3, 5, "#aa151b"),
  MX: verticales("#006847", "#fff", "#ce1126") + c(15, 10, 2.6, "#8c6a3f") + p("M12.5 11.5q2.5 2 5 0v1q-2.5 2-5 0z", "#006847"),
  AR: horizontales(["#74acdf"], ["#fff"], ["#74acdf"]) + c(15, 10, 2.4, "#f6b40e"),
  CO: horizontales(["#fcd116", 2], ["#003893"], ["#ce1126"]),
  CL: r(0, 0, 30, 10, "#fff") + r(0, 10, 30, 10, "#d52b1e") + r(0, 0, 10, 10, "#0039a6") + estrella(5, 5, 3.2, "#fff"),
  PE: verticales("#d91023", "#fff", "#d91023"),
  VE: horizontales(["#fcd116"], ["#00247d"], ["#cf142b"]) + [9, 11, 13, 15, 17, 19, 21].map((x, i) => c(x, 10.8 - [0, 1.2, 1.9, 2.2, 1.9, 1.2, 0][i], .65, "#fff")).join(""),
  EC: horizontales(["#fcdd09", 2], ["#034ea2"], ["#ed1c24"]) + c(15, 10, 2.8, "#7a5b2e"),
  UY: horizontales(["#fff"], ["#0038a8"], ["#fff"], ["#0038a8"], ["#fff"], ["#0038a8"], ["#fff"], ["#0038a8"], ["#fff"]) + r(0, 0, 11, 11.1, "#fff") + c(5.5, 5.5, 2.8, "#fcd116"),
  PY: horizontales(["#d52b1e"], ["#fff"], ["#0038a8"]) + c(15, 10, 2, "#3a7d44"),
  BO: horizontales(["#d52b1e"], ["#f9e300"], ["#007934"]),
  CR: horizontales(["#002b7f"], ["#fff"], ["#ce1126", 2], ["#fff"], ["#002b7f"]),
  PA: r(0, 0, 30, 20, "#fff") + r(15, 0, 15, 10, "#d21034") + r(0, 10, 15, 10, "#005293") + estrella(7.5, 5, 3, "#005293") + estrella(22.5, 15, 3, "#d21034"),
  DO: r(0, 0, 30, 20, "#fff") + r(0, 0, 13, 8, "#002d62") + r(17, 0, 13, 8, "#ce1126") + r(0, 12, 13, 8, "#ce1126") + r(17, 12, 13, 8, "#002d62"),
  GT: verticales("#4997d0", "#fff", "#4997d0") + c(15, 10, 2.4, "#3a7d44"),
  HN: horizontales(["#00bce4"], ["#fff"], ["#00bce4"]) + [[15, 10], [11, 8.5], [19, 8.5], [11, 11.8], [19, 11.8]].map(([x, y]) => estrella(x, y, 1.2, "#00bce4")).join(""),
  SV: horizontales(["#0047ab"], ["#fff"], ["#0047ab"]) + c(15, 10, 2.4, "#c8a400"),
  NI: horizontales(["#0067c6"], ["#fff"], ["#0067c6"]) + p("M15 7.5l2.6 4.5h-5.2z", "#c8a400"),
  CU: horizontales(["#002a8f"], ["#fff"], ["#002a8f"], ["#fff"], ["#002a8f"]) + p("M0 0l15 10L0 20z", "#cb1515") + estrella(5, 10, 3, "#fff"),
  PR: horizontales(["#ed0000"], ["#fff"], ["#ed0000"], ["#fff"], ["#ed0000"]) + p("M0 0l15 10L0 20z", "#0050f0") + estrella(5, 10, 3, "#fff"),
  US: horizontales(...Array.from({ length: 13 }, (_, i) => [i % 2 ? "#fff" : "#b22234"])) + r(0, 0, 13, 10.8, "#3c3b6e") + [2.5, 6.5, 10.5].flatMap((x) => [2.5, 5.5, 8.5].map((y) => c(x, y, .7, "#fff"))).join(""),
  CA: r(0, 0, 30, 20, "#fff") + r(0, 0, 7.5, 20, "#d80621") + r(22.5, 0, 7.5, 20, "#d80621") + p("M15 4l1.4 3 2-1-.8 5 2.4-2 .5 1.5 2-.3-1.2 3 .9.7-4 3 .3 1.5-3-.5v3h-1v-3l-3 .5.3-1.5-4-3 .9-.7-1.2-3 2 .3.5-1.5 2.4 2-.8-5 2 1z", "#d80621"),
  BR: r(0, 0, 30, 20, "#009b3a") + p("M15 2.5L27 10L15 17.5L3 10z", "#fedf00") + c(15, 10, 4, "#002776"),
  GB: r(0, 0, 30, 20, "#012169") + '<path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6.6"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="4"/>',
  PT: r(0, 0, 12, 20, "#046a38") + r(12, 0, 18, 20, "#da291c") + c(12, 10, 3.6, "#ffe900") + c(12, 10, 2, "#da291c"),
  FR: verticales("#002654", "#fff", "#ce1126"),
  DE: horizontales(["#000"], ["#dd0000"], ["#ffce00"]),
  IT: verticales("#009246", "#fff", "#ce2b37"),
  NL: horizontales(["#ae1c28"], ["#fff"], ["#21468b"]),
  BE: verticales("#000", "#fdda24", "#ef3340"),
  CH: r(0, 0, 30, 20, "#da291c") + r(13, 4, 4, 12, "#fff") + r(9, 8, 12, 4, "#fff"),
  IE: verticales("#169b62", "#fff", "#ff883e"),
  AD: verticales("#10069f", "#fedd00", "#d50032") + c(15, 10, 2.2, "#c8102e"),
  GQ: horizontales(["#3e9a00"], ["#fff"], ["#e32118"]) + p("M0 0l8 10-8 10z", "#0073ce")
};

function pais(zona) {
  return Object.keys(ZONAS).find((k) => ZONAS[k].split(" ").some((z) => z.endsWith("/") ? zona.startsWith(z) : z === zona));
}

// Instante en que en España son las 10:00 del día indicado (horario de invierno o de verano).
function instante(anio, mes, dia) {
  const horaEn = (d) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: ORIGEN, hour: "2-digit", hourCycle: "h23" }).format(d));
  const prueba = new Date(Date.UTC(anio, mes, dia, HORA - 1));
  return horaEn(prueba) === HORA ? prueba : new Date(Date.UTC(anio, mes, dia, HORA - 2));
}

function proximas(ahora) {
  const salidas = [];
  for (let i = 0; salidas.length < DIAS.length && i < 14; i++) {
    const d = new Date(Date.UTC(ahora.getUTCFullYear(), ahora.getUTCMonth(), ahora.getUTCDate() + i));
    if (!DIAS.includes(d.getUTCDay())) continue;
    const t = instante(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    if (t > ahora) salidas.push({ dia: d.getUTCDay(), t });
  }
  return salidas.sort((a, b) => DIAS.indexOf(a.dia) - DIAS.indexOf(b.dia));
}

const plural = { lunes: "lunes", martes: "martes", "miércoles": "miércoles", jueves: "jueves", viernes: "viernes", "sábado": "sábados", domingo: "domingos" };

export function textoHorario(zona, ahora = new Date()) {
  const dia = new Intl.DateTimeFormat("es-ES", { timeZone: zona, weekday: "long" });
  const hora = new Intl.DateTimeFormat("es-ES", { timeZone: zona, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const salidas = proximas(ahora).map((s) => ({ dia: plural[dia.format(s.t)], hora: hora.format(s.t) }));
  return salidas.every((s) => s.hora === salidas[0].hora)
    ? `los ${salidas.map((s) => s.dia).join(" y ")} a las ${salidas[0].hora}`
    : salidas.map((s) => `los ${s.dia} a las ${s.hora}`).join(" y ");
}

// País elegido a mano cuando la zona horaria no lo dice (se recuerda en este navegador).
const CLAVE = "qp-pais-horario";
const ZONA_DE = (k) => (k === "AR" ? "America/Argentina/Buenos_Aires" : ZONAS[k].split(" ")[0]);
const DETALLE = { US: ", este", CA: ", este", MX: ", centro", BR: ", Brasilia", ES: ", península" };

function guardado() {
  try { const k = localStorage.getItem(CLAVE); return k in ZONAS ? k : undefined; } catch { return undefined; }
}

export function pintar(zona, forzado) {
  const linea = document.getElementById("pasarela-horario");
  if (!linea) return;
  const detectado = zona ? pais(zona) : undefined;
  const elegido = detectado ? undefined : forzado || guardado();
  const codigo = detectado || elegido;
  const zonaUsada = elegido ? ZONA_DE(elegido) : zona || ORIGEN;
  const de = codigo ? "hora de " + NOMBRES[codigo] + (elegido ? DETALLE[elegido] || "" : "") : zona ? "tu hora" : "hora de España";
  const texto = document.createElement("span");
  texto.textContent = `Artículos nuevos ${textoHorario(zonaUsada)} (${de})`;
  linea.replaceChildren(texto);
  if (codigo) {
    linea.insertAdjacentHTML("afterbegin", `<svg class="bandera" viewBox="0 0 30 20" role="img" aria-label="Bandera de ${NOMBRES[codigo]}">${BANDERAS[codigo]}</svg>`);
  }
  if (detectado) return;

  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "horario-cambiar";
  boton.textContent = "Cambiar horario de tu país";
  boton.setAttribute("aria-expanded", "false");
  boton.setAttribute("aria-controls", "horario-banderas");

  const rejilla = document.createElement("div");
  rejilla.id = "horario-banderas";
  rejilla.className = "horario-banderas";
  rejilla.hidden = true;
  rejilla.setAttribute("role", "group");
  rejilla.setAttribute("aria-label", "Elige tu país");
  const mostrar = (abierta) => {
    rejilla.hidden = !abierta;
    boton.setAttribute("aria-expanded", String(abierta));
  };
  Object.keys(ZONAS)
    .sort((a, b) => NOMBRES[a].localeCompare(NOMBRES[b], "es"))
    .forEach((k) => {
      const opcion = document.createElement("button");
      opcion.type = "button";
      opcion.className = "horario-opcion";
      opcion.title = NOMBRES[k];
      opcion.setAttribute("aria-label", NOMBRES[k]);
      opcion.setAttribute("aria-pressed", String(k === elegido));
      opcion.innerHTML = `<svg class="bandera" viewBox="0 0 30 20" aria-hidden="true">${BANDERAS[k]}</svg>`;
      opcion.addEventListener("click", () => {
        try { localStorage.setItem(CLAVE, k); } catch { /* sin almacenamiento: la elección no se recuerda */ }
        pintar(zona, k);
        linea.querySelector(".horario-cambiar").focus();
      });
      rejilla.append(opcion);
    });
  boton.addEventListener("click", () => mostrar(rejilla.hidden));
  rejilla.addEventListener("keydown", (e) => { if (e.key === "Escape") { mostrar(false); boton.focus(); } });
  linea.append(boton, rejilla);
}

pintar(Intl.DateTimeFormat().resolvedOptions().timeZone);
