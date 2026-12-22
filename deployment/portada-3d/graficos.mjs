// Dibuja los cinco gráficos del panel de funciones y los deja en index.html, entre
// las marcas <!-- grafico:nombre --> y <!-- /grafico -->. Uso: node deployment/portada-3d/graficos.mjs
import fs from "node:fs";

const n = (v) => String(+v.toFixed(1));
const azar = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const texto = (x, y, t, clase = "", extra = "") => `<text x="${n(x)}" y="${n(y)}"${clase ? ` class="${clase}"` : ""}${extra}>${t}</text>`;
const svg = (alto, resumen, dentro) => `<svg viewBox="0 0 360 ${alto}" role="img" aria-label="${resumen}">${dentro}</svg>`;

// Los siete sistemas de ejemplo de las capturas de la v0.8.3 (datos simulados).
const SISTEMAS = ["tendencia ETH", "tendencia ETH", "ruptura BTC", "canal CL", "medias NQ", "reversión NQ", "rango GC"].map((t, i) => ["ABCDEFG"[i], t]);
const SOLAPE = [
  [100, 89, 38, 42, 38, 40, 43], [89, 100, 39, 42, 39, 40, 42], [38, 39, 100, 40, 39, 39, 41],
  [42, 42, 40, 100, 45, 43, 43], [38, 39, 39, 45, 100, 46, 41], [40, 40, 39, 43, 46, 100, 39],
  [43, 42, 41, 43, 41, 39, 100],
];
const VOLATILIDAD = [3.3, 3.4, 4.0, 4.6, 4.7, 4.6, 4.6];

// Un solo tono, de oscuro (0 %) a claro (100 %).
const tono = (v) => { const a = [18, 40, 66]; const b = [97, 205, 250]; const t = (v / 100) ** 1.5; return `rgb(${a.map((c, i) => Math.round(c + (b[i] - c) * t)).join(" ")})`; };

const graficos = {
  solapamiento() {
    const x0 = 122; const w = 38.6; const h = 28; let s = "";
    for (let f = 1; f < 7; f += 1) {
      const y = (f - 1) * h;
      s += texto(0, y + 18, `<tspan class="g-fuerte">${SISTEMAS[f][0]}</tspan> · ${SISTEMAS[f][1]}`);
      for (let c = 0; c < f; c += 1) {
        const v = SOLAPE[f][c]; const par = v > 80; const x = x0 + c * w;
        s += `<g class="g-celda${par ? " es-par" : ""}" style="--i:${f + c}" data-dato="${v} %|${SISTEMAS[f][0]} y ${SISTEMAS[c][0]}, a la vez en mercado"><rect x="${n(x)}" y="${y}" width="${n(w - 2)}" height="${h - 2}" rx="3" fill="${tono(v)}"/>${texto(x + w / 2 - 1, y + 17.5, v, "g-num")}</g>`;
      }
    }
    for (let c = 0; c < 6; c += 1) s += texto(x0 + c * w + w / 2 - 1, 6 * h + 14, SISTEMAS[c][0], "g-centro g-fuerte");
    s += `<path class="g-guia" d="M${n(x0 + w + 3)} 13H${n(x0 + w * 2 + 6)}"/>${texto(x0 + w * 2 + 12, 11, "A y B: casi la misma apuesta", "g-fuerte")}${texto(x0 + w * 2 + 12, 25, "los dos, tendencia en ETH")}`;
    return ["Tiempo a la vez en mercado (%)", svg(186, "Matriz de siete sistemas de ejemplo. A y B coinciden en mercado el 89 % del tiempo; las demás parejas, entre el 38 % y el 46 %.", s)];
  },

  pesos() {
    const h = 23; let s = texto(122, 9, "Volatilidad anual") + texto(258, 9, "Aporte al riesgo");
    SISTEMAS.forEach(([l, nombre], i) => {
      const y = 20 + i * h; const v = VOLATILIDAD[i]; const barra = (x, ancho, clase) => `<path class="g-barra ${clase}" style="--i:${i}" d="M${x} ${y}h${n(ancho - 4)}a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h${n(-(ancho - 4))}z"/>`;
      s += `<g data-dato="${String(v.toFixed(1)).replace(".", ",")} %|volatilidad de ${l}, con el 14 % del riesgo"><rect x="0" y="${y - 4}" width="360" height="${h}" fill="transparent"/>${texto(0, y + 11, `<tspan class="g-fuerte">${l}</tspan> · ${nombre}`)}${barra(122, v * 17, "g-azul")}${texto(122 + v * 17 + 6, y + 11, `${v.toFixed(1).replace(".", ",")} %`, "g-valor")}${barra(258, 58, "g-oro")}${texto(322, y + 11, "14 %", "g-valor")}</g>`;
    });
    s += `<path class="g-eje" d="M122 16V179M258 16V179"/>`;
    return ["Igual aporte al riesgo", svg(186, "Dos grupos de barras para siete sistemas de ejemplo: la volatilidad va del 3,3 % al 4,7 % y el aporte al riesgo es del 14 % en todos.", s)];
  },

  "prop-firms"() {
    const [x0, x1, techo, suelo, y0] = [0, 352, 26, 150, 96]; const r = azar(90210); let lineas = ""; let finales = "";
    for (let k = 0; k < 34; k += 1) {
      let y = y0; let x = x0; let d = `M${x} ${y}`; const deriva = (r() - 0.46) * 3.4; let fin = "";
      while (x < x1 && !fin) {
        x += 8; y += (r() - 0.5) * 24 - deriva;
        if (y <= techo) { y = techo; fin = "si"; } else if (y >= suelo) { y = suelo; fin = "no"; }
        d += `L${n(x)} ${n(y)}`;
      }
      const clase = fin === "si" ? "es-si" : fin === "no" ? "es-no" : "es-abierto";
      const nota = fin === "si" ? "Llega al objetivo|recorrido simulado" : fin === "no" ? "Toca el límite|recorrido simulado" : "Sigue abierto|recorrido simulado";
      lineas += `<path class="g-camino ${clase}" pathLength="1" style="--i:${k % 12}" d="${d}" data-dato="${nota}"/>`;
      if (fin) finales += `<circle class="g-final ${clase}" style="--i:${k % 12}" cx="${n(x)}" cy="${n(y)}" r="4"/>`;
    }
    const s = `<path class="g-eje" d="M0 ${y0}H360"/>${lineas}<path class="g-umbral" d="M0 ${techo}H360M0 ${suelo}H360"/>${finales}${texto(0, 14, "Objetivo de beneficio", "g-fuerte")}${texto(0, suelo + 18, "Límite de pérdida", "g-fuerte")}${texto(360, suelo + 18, "Días de evaluación →", "g-fin")}`
      + `<g transform="translate(186 10)"><circle class="g-final es-si es-leyenda" cx="0" cy="0" r="4"/>${texto(9, 4, "Lo alcanza")}<circle class="g-final es-no es-leyenda" cx="86" cy="0" r="4"/>${texto(95, 4, "Toca el límite")}</g>`;
    return ["Montecarlo de una evaluación", svg(186, "Recorridos simulados de una cuenta de evaluación: unos alcanzan el objetivo de beneficio y otros tocan antes el límite de pérdida.", s)];
  },

  exportacion() {
    const r = azar(3307); const x0 = 6; const paso = 11.8; const velas = []; let p = 100;
    const plan = [-1, -1, 1.1, 1.5, 1.3, 1.6, 0.9, -0.8, -1.4, -1.2, -0.9, 0.4, 1.4, 1.6, 1.2, 1.5, 1, -0.9, -1.2, -0.7, 0.9, 1.4, 1.5, 1.3, 1, -0.6, -1, -0.5, 0.6, 0.8];
    for (const e of plan) { const a = p; p = Math.max(12, Math.min(112, p - e * 7.4 - (r() - 0.5) * 8)); velas.push([a, p, Math.min(a, p) - r() * 6, Math.max(a, p) + r() * 6]); }
    const X = (i) => x0 + i * paso; const ops = [[3, 7], [13, 17], [21, 25]]; let s = "";
    for (const [a, b] of ops) s += `<rect class="g-franja" x="${n(X(a))}" y="0" width="${n(X(b) - X(a))}" height="184"/>`;
    velas.forEach(([a, c, alto, bajo], i) => {
      const sube = c <= a; const y = Math.min(a, c);
      s += `<g class="g-vela${sube ? " es-sube" : ""}" style="--i:${i}"><path d="M${n(X(i))} ${n(alto)}V${n(bajo)}"/><rect x="${n(X(i) - 3.5)}" y="${n(y)}" width="7" height="${n(Math.max(1.5, Math.abs(a - c)))}" rx="1"/></g>`;
    });
    for (const [fila, nombre, clase] of [[0, "Motor", "g-azul"], [1, "NinjaTrader 8", "g-oro"]]) {
      const y = 146 + fila * 28; s += texto(0, y - 5, nombre, "g-fuerte") + `<path class="g-eje" d="M0 ${y + 4}H360"/>`;
      ops.forEach(([a, b], i) => { s += `<g data-dato="Mismas velas|operación ${i + 1}: entrada y salida en ${nombre}"><rect x="${n(X(a))}" y="${y - 6}" width="${n(X(b) - X(a))}" height="20" fill="transparent"/><rect class="g-tramo ${clase}" style="--i:${i * 3 + fila}" x="${n(X(a))}" y="${y}" width="${n(X(b) - X(a))}" height="8" rx="4"/></g>`; });
    }
    return ["Entradas y salidas en la misma vela", svg(186, "Gráfico de velas de ejemplo con tres operaciones: las del motor y las de NinjaTrader 8 empiezan y terminan en las mismas velas.", s)];
  },

  analizador() {
    // Familias, estudios y vistas tal como aparecen en «Análisis de patrones».
    const familias = [["Velas y figuras", "Hombro-cabeza-hombro"], ["Sesión y apertura", "Initial Balance"], ["Perfil y VWAP", "Cierre según el perfil"], ["Fibonacci", "Fibonacci y el azar"], ["Régimen y volatilidad", "Tiempo en tendencia"], ["Indicadores y calendario", "Extremos del RSI"]];
    const iconos = ["M4 3v14M2 6h4v7H2zM13 1v14M11 4h4v6h-4z", "M9 1a8 8 0 1 0 .1 0M9 5v5l3 2", "M1 2v15M1 4h7M1 8h14M1 12h10M1 16h5", "M1 2h16M1 8h16M1 12h16M1 17h16", "M1 11l4-6 4 9 4-12 4 7", "M1 15l5-6 4 3 7-9M12 3h5v5"];
    let s = `<rect class="g-selector" x="0" y="0" width="222" height="26" rx="7"/><rect class="g-elegida" x="2" y="2" width="72" height="22" rx="5"/>${texto(38, 17, "Catálogo", "g-centro g-fuerte")}${texto(111, 17, "Explorador", "g-centro")}${texto(185, 17, "Fichas", "g-centro")}`;
    familias.forEach(([f, estudio], i) => {
      const x = (i % 2) * 182; const y = 36 + Math.floor(i / 2) * 51;
      s += `<g class="g-ficha" style="--i:${i * 2}"><rect x="${x + 0.5}" y="${y + 0.5}" width="177" height="44" rx="7"/><path class="g-icono" transform="translate(${x + 11} ${y + 13})" d="${iconos[i]}"/>${texto(x + 38, y + 19, f, "g-fuerte")}${texto(x + 38, y + 34, estudio)}</g>`;
    });
    return ["«Análisis de patrones», vista Catálogo", svg(186, "Catálogo de estudios por familias: velas y figuras, sesión y apertura, perfil y VWAP, Fibonacci, régimen y volatilidad, e indicadores y calendario. Tiene tres vistas: Catálogo, Explorador y Fichas.", s)];
  },
};

const ruta = new URL("../../index.html", import.meta.url); let html = fs.readFileSync(ruta, "utf8");
for (const [nombre, hacer] of Object.entries(graficos)) {
  const [titulo, dibujo] = hacer(); const marca = new RegExp(`<!-- grafico:${nombre} -->[\\s\\S]*?<!-- /grafico -->`);
  if (!marca.test(html)) throw new Error(`Falta la marca de ${nombre} en index.html`);
  const nota = nombre === "analizador" ? "" : "<span>Ejemplo simulado</span>";
  html = html.replace(marca, () => `<!-- grafico:${nombre} --><figure class="funcion-grafico"><figcaption>${titulo}${nota}</figcaption>${dibujo}</figure><!-- /grafico -->`);
  console.log(nombre, dibujo.length);
}
fs.writeFileSync(ruta, html);
