// «¿Ventaja o suerte?»: falsación de la señal y ruina por horizonte con datos
// reales del motor (content/ventaja.json). Todo se pinta en SVG/HTML, sin librerías.
const NS = "http://www.w3.org/2000/svg";
const C = { text: "#9aaec7", grid: "#253a60", soft: "#8fb3d9", accent: "#4fc3f7", green: "#2ecc71", red: "#e74c3c", amber: "#f1c40f", bg: "#0d1424" };
const W = 480, H = 230, PL = 12, PR = 12, PT = 34, PB = 40;
const num = (v, d = 1) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
const signed = (v) => `${v >= 0 ? "+" : "−"}${num(Math.abs(v))} %`;
const pct = (p) => {
  const v = p * 100;
  if (v === 0) return "0 %";
  if (v < 0.1) return "<0,1 %";
  if (v < 10) return `${num(v, 1)} %`;
  return `${num(v, 0)} %`;
};
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function el(tag, attrs = {}, text) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (text !== undefined) n.textContent = text;
  return n;
}

function radios(buttons, selected) {
  for (const b of buttons) b.setAttribute("aria-checked", String(b === selected));
}

export async function initVentaja() {
  const root = document.getElementById("ventaja");
  if (!root) return;
  let data;
  try {
    const r = await fetch(new URL("../../content/ventaja.json", import.meta.url), { signal: AbortSignal.timeout(8000) });
    data = await r.json();
  } catch {
    root.querySelector("#edge-verdict").textContent = "No se han podido cargar los datos del ejemplo.";
    return;
  }

  const svg = root.querySelector("#edge-hist");
  const runBtn = root.querySelector("#edge-run");
  const sysBtns = [...root.querySelectorAll("[data-edge-system]")];
  const uBtns = [...root.querySelectorAll("[data-edge-u]")];
  const slider = root.querySelector("#edge-risk");
  const out = root.querySelector("#edge-risk-out");
  const bars = root.querySelector("#edge-bars");
  const marks = root.querySelector("#edge-marks");
  const help = root.querySelector("#edge-risk-help");
  const freqNote = root.querySelector("#edge-freq");
  // Las operaciones no son un horizonte universal: su equivalencia en tiempo
  // depende de la frecuencia del sistema (años en swing, semanas en scalping).
  const aniosMuestra = (new Date(data.hasta) - new Date(data.desde)) / (365.2425 * 864e5);
  const opsAnio = () => sys.operaciones / aniosMuestra;
  const duracion = (ops) => {
    const anios = ops / opsAnio();
    if (anios >= 100) return "más de un siglo";
    if (anios >= 2) return `≈ ${num(anios, 0)} años`;
    return `≈ ${num(anios * 12, 0)} meses`;
  };
  const riesgos = data.riesgos;
  root.querySelectorAll("[data-edge-copies]").forEach((n) => (n.textContent = data.n_copias));
  slider.max = String(riesgos.length - 1);

  let sys = data.sistemas[0];
  let umbral = 0.3;
  let timer = null;

  // ---------------------------------------------------------- histograma
  const bins = 28;
  function scaleFor(s) {
    const lo = Math.min(...s.azar, s.retorno_pct), hi = Math.max(...s.azar, s.retorno_pct);
    const pad = (hi - lo) * 0.06;
    return { lo: lo - pad, hi: hi + pad };
  }
  function counts(values, sc) {
    const c = new Array(bins).fill(0);
    for (const v of values) c[Math.min(bins - 1, Math.max(0, Math.floor((v - sc.lo) / (sc.hi - sc.lo) * bins)))]++;
    return c;
  }
  function drawHist(shown, final) {
    const sc = scaleFor(sys);
    const full = counts(sys.azar, sc);
    const maxC = Math.max(...full);
    const c = counts(sys.azar.slice(0, shown), sc);
    const x = (v) => PL + (v - sc.lo) / (sc.hi - sc.lo) * (W - PL - PR);
    const bw = (W - PL - PR) / bins;
    svg.replaceChildren();
    for (let i = 0; i <= 3; i++) {
      const y = PT + i * (H - PT - PB) / 3;
      svg.append(el("path", { d: `M${PL} ${y}H${W - PR}`, stroke: C.grid, "stroke-width": 1, opacity: 0.5 }));
    }
    const base = H - PB;
    c.forEach((n, i) => {
      if (!n) return;
      const h = n / maxC * (H - PT - PB);
      svg.append(el("rect", { x: PL + i * bw + 1, y: base - h, width: Math.max(1, bw - 3), height: h, rx: 2, fill: C.soft, opacity: 0.55 }));
    });
    // eje: 0 % y extremos
    const zero = x(0);
    if (zero > PL && zero < W - PR) {
      svg.append(el("path", { d: `M${zero} ${PT - 6}V${base}`, stroke: C.text, "stroke-dasharray": "3 4", opacity: 0.6 }));
      svg.append(el("text", { x: zero, y: base + 18, fill: C.text, "font-size": 13, "text-anchor": "middle" }, "0 %"));
    }
    svg.append(el("path", { d: `M${PL} ${base}H${W - PR}`, stroke: C.grid }));
    svg.append(el("text", { x: PL, y: base + 32, fill: C.text, "font-size": 13 }, `${shown} de ${sys.azar.length} copias al azar`));
    if (final) {
      const sx = x(sys.retorno_pct);
      const col = sys.p_valor < 0.05 ? C.amber : C.red;
      svg.append(el("path", { d: `M${sx} ${PT - 12}V${base}`, stroke: col, "stroke-width": 3 }));
      const anchor = sx > W * 0.6 ? "end" : "start";
      svg.append(el("text", { x: sx + (anchor === "end" ? -8 : 8), y: PT - 2, fill: col, "font-size": 15, "font-weight": 700, "text-anchor": anchor }, `${sys.autor}: ${signed(sys.retorno_pct)}`));
    }
  }

  function readout(final) {
    const set = (id, v) => (root.querySelector(id).textContent = v);
    const verdict = root.querySelector("#edge-verdict");
    if (!final) {
      ["#edge-real", "#edge-mean", "#edge-pct", "#edge-p"].forEach((id) => set(id, "—"));
      return;
    }
    set("#edge-real", signed(sys.retorno_pct));
    set("#edge-mean", signed(sys.media_azar));
    set("#edge-pct", `${num(sys.percentil, 0)} %`);
    set("#edge-p", num(sys.p_valor, 3));
    verdict.classList.toggle("is-good", sys.p_valor < 0.05);
    verdict.classList.toggle("is-bad", sys.p_valor >= 0.05);
    verdict.textContent = sys.p_valor < 0.05
      ? `La señal aporta: solo ${num(100 - sys.percentil, 0)} de cada 100 copias al azar igualan al sistema. Merece seguir estudiándolo, fuera de muestra y en otros activos.`
      : `Entrar al azar con la misma gestión gana lo mismo o más en el ${num(100 - sys.percentil, 0)} % de las copias. Con estos parámetros, la señal no aporta nada.`;
  }

  function run() {
    clearInterval(timer);
    runBtn.disabled = true;
    readout(false);
    root.querySelector("#edge-verdict").className = "edge-verdict";
    root.querySelector("#edge-verdict").textContent = "Moviendo las entradas a velas al azar…";
    if (reduced()) {
      drawHist(sys.azar.length, true);
      readout(true);
      runBtn.disabled = false;
      return;
    }
    let shown = 0;
    const step = Math.ceil(sys.azar.length / 45);
    timer = setInterval(() => {
      shown = Math.min(sys.azar.length, shown + step);
      drawHist(shown, false);
      if (shown >= sys.azar.length) {
        clearInterval(timer);
        drawHist(shown, true);
        readout(true);
        runBtn.disabled = false;
      }
    }, 40);
  }

  // ---------------------------------------------------------- ruina
  const idxOf = (f) => riesgos.reduce((best, r, i) => (Math.abs(r - f) < Math.abs(riesgos[best] - f) ? i : best), 0);
  function drawMarks() {
    marks.replaceChildren();
    const add = (f, label, cls) => {
      const i = idxOf(f);
      const m = document.createElement("span");
      m.className = `edge-mark ${cls}`;
      m.style.left = `${i / (riesgos.length - 1) * 100}%`;
      m.textContent = label;
      marks.append(m);
    };
    add(0.01, "1 %", "");
    if (sys.kelly) {
      add(sys.kelly / 2, "½ Kelly", "is-amber");
      if (sys.kelly <= riesgos.at(-1)) add(sys.kelly, "Kelly", "is-red");
    }
  }
  function drawRuina() {
    const i = Number(slider.value);
    const f = riesgos[i];
    out.textContent = `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 }).format(f * 100)} %`;
    bars.replaceChildren();
    for (const hz of data.horizontes) {
      const p = sys.ruina[`${umbral}|${hz}`][i];
      const row = document.createElement("div");
      row.className = "edge-bar";
      const tone = p < 0.05 ? "is-good" : p < 0.3 ? "is-amber" : "is-bad";
      row.innerHTML = `<span>${hz} operaciones<small>${duracion(hz)}</small></span><div class="edge-track"><i class="${tone}" style="width:${Math.max(p * 100, p > 0 ? 1.5 : 0)}%"></i></div><strong class="${tone}">${pct(p)}</strong>`;
      bars.append(row);
    }
    if (freqNote) {
      freqNote.textContent = `Este sistema hace unas ${num(opsAnio(), 1)} operaciones al año: 250 operaciones son ${duracion(250).replace("≈ ", "unos ")}. El número de operaciones no es un horizonte universal. En un sistema intradía de 3 operaciones al día, 250 son unos 4 meses; en uno de scalping de 20 al día, unas 2,5 semanas y casi siempre un solo régimen de mercado. Ahí la ruina hay que medirla en meses y Kelly necesita varios años de muestra.`;
    }
    const p100 = sys.ruina[`${umbral}|100`][i];
    const u = num(umbral * 100, 0);
    if (sys.kelly) {
      const vecesK = f / sys.kelly;
      help.textContent = `Con un ${out.textContent} por operación (${num(vecesK, 2)} veces Kelly), ${pct(p100)} de las secuencias de 100 operaciones caen un ${u} % o más. Kelly (${num(sys.kelly * 100, 1)} %) maximiza el crecimiento, pero sus caídas son muy profundas.`;
    } else {
      help.textContent = `Este sistema no tiene Kelly: sin ventaja no hay tamaño que haga crecer la cuenta. Con un ${out.textContent} por operación, ${pct(p100)} de las secuencias de 100 operaciones caen un ${u} % o más.`;
    }
  }

  // ---------------------------------------------------------- eventos
  function selectSystem(btn) {
    radios(sysBtns, btn);
    sys = data.sistemas.find((s) => s.clave === btn.dataset.edgeSystem) || data.sistemas[0];
    clearInterval(timer);
    runBtn.disabled = false;
    drawHist(0, false);
    readout(false);
    const v = root.querySelector("#edge-verdict");
    v.className = "edge-verdict";
    v.textContent = `${sys.plantilla}: ${sys.regla} ${sys.operaciones} operaciones. Pulsa «Lanzar».`;
    drawMarks();
    drawRuina();
  }
  sysBtns.forEach((b) => b.addEventListener("click", () => selectSystem(b)));
  root.querySelector(".edge-systems").addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const i = sysBtns.findIndex((b) => b.getAttribute("aria-checked") === "true");
    const next = sysBtns[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : sysBtns.length - 1)) % sysBtns.length];
    next.focus();
    selectSystem(next);
  });
  uBtns.forEach((b) => b.addEventListener("click", () => { radios(uBtns, b); umbral = Number(b.dataset.edgeU); drawRuina(); }));
  slider.addEventListener("input", drawRuina);
  runBtn.addEventListener("click", run);

  slider.value = String(idxOf(0.01));
  selectSystem(sysBtns[0]);
}
