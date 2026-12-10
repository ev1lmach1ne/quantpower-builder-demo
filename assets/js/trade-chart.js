// Gráfico interactivo del laboratorio de resultados: velas japonesas normales (OHLC), indicadores, señales,
// entradas y salidas del motor sobre la serie sintética completa. Se dibuja en <canvas>, sin librerías.
//   · Arrastrar: mover · Ctrl + rueda, pellizco o botones +/−: ampliar · doble clic: acercar · Inicio: ver todo
//   · Cruceta con precio y hora en los ejes y panel con los valores de la vela y de los indicadores.
const nf = (d) => new Intl.NumberFormat("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d });
const f2 = nf(2), f1 = nf(1), f0 = nf(0);
const fecha = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const diaMes = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", day: "2-digit", month: "short" });
const hora = new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function nice(range, count) {
  const raw = range / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  return (norm < 1.5 ? 1 : norm < 3 ? 2 : norm < 7 ? 5 : 10) * mag;
}

const PALETA = ["#f1c40f", "#b38af6", "#4fc3f7", "#e67e22"];
const MIN_VELAS = 16;

export class TradeChart {
  constructor(root, { onTradeClick } = {}) {
    this.root = root;
    this.onTradeClick = onTradeClick || (() => {});
    this.mode = "chart";
    this.view = { start: 0, end: 1 };
    this.cross = null;
    this.selected = null;
    this.drag = null;
    this.pointers = new Map();
    root.classList.add("tc");
    root.innerHTML = `
      <div class="tc-toolbar">
        <div class="tc-buttons" role="group" aria-label="Controles del gráfico">
          <button type="button" data-tc="izq" aria-label="Mover a la izquierda" title="Mover a la izquierda">←</button>
          <button type="button" data-tc="der" aria-label="Mover a la derecha" title="Mover a la derecha">→</button>
          <button type="button" data-tc="menos" aria-label="Alejar" title="Alejar">−</button>
          <button type="button" data-tc="mas" aria-label="Acercar" title="Acercar">+</button>
          <button type="button" data-tc="todo" title="Ver toda la serie">Todo</button>
          <button type="button" data-tc="inicio" title="Volver a la vista inicial">Restablecer</button>
        </div>
        <span class="tc-range" data-tc-range aria-live="off"></span>
        <span class="tc-kind" data-tc-kind>Velas japonesas normales (OHLC), no Heikin Ashi</span>
      </div>
      <div class="tc-stage">
        <canvas class="tc-canvas" tabindex="0" role="img"></canvas>
        <div class="tc-tip" hidden></div>
      </div>
      <canvas class="tc-overview" aria-hidden="true"></canvas>
      <p class="tc-help">Arrastra para moverte · Ctrl + rueda, pellizco o los botones para ampliar · doble clic para acercar · clic en una operación para seleccionarla</p>`;
    this.canvas = root.querySelector(".tc-canvas");
    this.over = root.querySelector(".tc-overview");
    this.tip = root.querySelector(".tc-tip");
    this.range = root.querySelector("[data-tc-range]");
    this.kind = root.querySelector("[data-tc-kind]");
    this.ctx = this.canvas.getContext("2d");
    this.octx = this.over.getContext("2d");
    this.bind();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(root);
  }

  // ---------------------------------------------------------------- datos
  setSample({ times, candles, indicators, sample, mode }) {
    this.times = times.map((t) => Date.parse(t));
    this.o = candles.open; this.hh = candles.high; this.l = candles.low; this.c = candles.close;
    this.n = this.c.length;
    this.overlays = indicators.overlays;
    this.panelDefs = this.agrupar(indicators.panels);
    this.sample = sample;
    this.trades = sample.trades;
    this.equity = sample.equity;
    let pico = -Infinity;
    this.dd = this.equity.map((v) => { pico = Math.max(pico, v); return (v / pico - 1) * 100; });
    this.mode = mode || this.mode;
    this.byBar = new Map();
    for (const t of this.trades) {
      for (const [bar, tipo] of [[t.signalIndex, "S"], [t.start, "E"], [t.end, "X"]]) {
        if (!this.byBar.has(bar)) this.byBar.set(bar, []);
        this.byBar.get(bar).push(`${tipo}${t.number}`);
      }
    }
    this.selected = this.selected && this.trades.some((t) => t.number === this.selected) ? this.selected : null;
    this.resetView();
    this.resize();
  }

  agrupar(panels) {
    const grupos = [];
    for (const p of panels) {
      if (/^Señal/.test(p.name) && grupos.length) grupos[grupos.length - 1].push(p);
      else grupos.push([p]);
    }
    return grupos;
  }

  setMode(mode) { this.mode = mode; this.cross = null; this.hideTip(); this.resize(); }

  resetView() {
    const w = this.sample ? this.sample.warmup : 0;
    const span = Math.min(this.n, 520);
    this.view = { start: Math.max(0, w - 12), end: Math.max(0, w - 12) + span };
    this.clampView();
  }

  verTodo() { this.view = { start: 0, end: this.n }; this.redraw(); }

  focusTrade(number) {
    this.selected = number || null;
    const t = this.trades.find((x) => x.number === number);
    if (t) {
      const span = Math.max(70, (t.end - t.signalIndex) + 50);
      const centro = (t.signalIndex + t.end) / 2;
      this.view = { start: centro - span / 2, end: centro + span / 2 };
      this.clampView();
    }
    this.redraw();
  }

  clampView() {
    let { start, end } = this.view;
    let span = clamp(end - start, Math.min(MIN_VELAS, this.n), this.n);
    start = clamp(start, 0, this.n - span);
    this.view = { start, end: start + span };
  }

  // ---------------------------------------------------------------- geometría
  resize() {
    if (!this.sample) return;
    const w = Math.max(280, this.root.clientWidth);
    const compact = w < 560;
    this.w = w;
    this.compact = compact;
    this.padL = 8; this.padR = compact ? 50 : 62; this.axisH = 24;
    const paneH = compact ? 60 : 84;
    this.panes = [];
    if (this.mode === "equity") {
      this.panes.push({ type: "equity", h: compact ? 240 : 330 }, { type: "dd", h: compact ? 80 : 110 });
    } else {
      this.panes.push({ type: "price", h: compact ? 270 : 380 });
      for (const grupo of this.panelDefs) this.panes.push({ type: "panel", series: grupo, h: paneH });
    }
    let y = 6;
    for (const p of this.panes) { p.y = y; y += p.h + 8; }
    this.h = y - 8 + this.axisH;
    this.plotW = w - this.padL - this.padR;
    const dpr = window.devicePixelRatio || 1;
    this.dpr = dpr;
    for (const [cv, ancho, alto] of [[this.canvas, w, this.h], [this.over, w, 46]]) {
      cv.width = Math.round(ancho * dpr); cv.height = Math.round(alto * dpr);
      cv.style.width = `${ancho}px`; cv.style.height = `${alto}px`;
    }
    this.canvas.setAttribute("aria-label", `Gráfico de velas, indicadores y ${this.trades.length} operaciones del motor sobre ${this.n} velas H1 sintéticas. ${this.mode === "equity" ? "Vista de capital y drawdown." : ""} Hay una tabla de operaciones con los mismos datos.`);
    this.colores();
    this.redraw();
  }

  colores() {
    const s = getComputedStyle(this.root);
    const v = (n, d) => { const x = s.getPropertyValue(n).trim(); return /^#[0-9a-f]{6}$/i.test(x) ? x : d; };
    this.col = { bg: v("--bg-deep", "#0a1020"), grid: "#1d2d4c", border: v("--border", "#253a60"), text: v("--text-muted", "#8fa3bf"),
      strong: v("--text-strong", "#e8f0fb"), accent: v("--accent", "#4fc3f7"), green: v("--green", "#2ecc71"), red: v("--red", "#e74c3c"),
      amber: v("--amber", "#f1c40f") };
  }

  xOf(i) { return this.padL + (i + .5 - this.view.start) / (this.view.end - this.view.start) * this.plotW; }
  iOf(x) { return this.view.start + (x - this.padL) / this.plotW * (this.view.end - this.view.start) - .5; }

  // ---------------------------------------------------------------- dibujo
  redraw() {
    if (!this.sample || !this.w) return;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => { this.draw(); this.drawOverview(); this.updateRange(); });
  }

  updateRange() {
    const a = Math.max(1, Math.round(this.view.start) + 1), b = Math.min(this.n, Math.round(this.view.end));
    this.range.textContent = `Velas ${f0.format(a)}–${f0.format(b)} de ${f0.format(this.n)}`;
    this.kind.hidden = this.mode === "equity";
  }

  draw() {
    const { ctx, col } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.fillStyle = col.bg;
    ctx.fillRect(0, 0, this.w, this.h);
    const i0 = Math.max(0, Math.floor(this.view.start) - 1), i1 = Math.min(this.n - 1, Math.ceil(this.view.end) + 1);
    this.i0 = i0; this.i1 = i1;
    for (const pane of this.panes) {
      ctx.save();
      ctx.beginPath(); ctx.rect(this.padL, pane.y, this.plotW, pane.h); ctx.clip();
      ctx.fillStyle = "#0d1527"; ctx.fillRect(this.padL, pane.y, this.plotW, pane.h);
      this.shade(pane);
      if (pane.type === "price") this.drawPrice(pane, i0, i1);
      else if (pane.type === "panel") this.drawPanel(pane, i0, i1);
      else if (pane.type === "equity") this.drawEquity(pane, i0, i1);
      else this.drawDd(pane, i0, i1);
      ctx.restore();
      ctx.strokeStyle = col.border; ctx.lineWidth = 1;
      ctx.strokeRect(this.padL + .5, pane.y + .5, this.plotW - 1, pane.h - 1);
    }
    this.drawTimeAxis();
    this.drawCross();
  }

  shade(pane) {
    const { ctx, col } = this;
    const w = this.sample.warmup;
    if (w > this.view.start) {
      ctx.fillStyle = "#ffffff08";
      ctx.fillRect(this.padL, pane.y, Math.max(0, this.xOf(w - .5) - this.padL), pane.h);
    }
    const cut = this.sample.cut;
    if (typeof cut === "number" && cut > 0 && cut < this.n) {
      const x = this.xOf(cut - .5);
      if (x > this.padL && x < this.padL + this.plotW) {
        ctx.setLineDash([3, 4]); ctx.strokeStyle = col.amber + "99"; ctx.beginPath(); ctx.moveTo(x, pane.y); ctx.lineTo(x, pane.y + pane.h); ctx.stroke(); ctx.setLineDash([]);
        if (pane.y === 6) { ctx.fillStyle = col.amber; ctx.font = "10px 'JetBrains Mono', monospace"; ctx.textAlign = "left"; ctx.fillText("OOS →", x + 5, pane.y + 13); ctx.textAlign = "right"; ctx.fillText("← IS", x - 5, pane.y + 13); }
      }
    }
  }

  scale(pane, lo, hi, pad = 6) {
    if (!(hi > lo)) { hi = lo + 1; }
    const m = (hi - lo) * .06;
    lo -= m; hi += m;
    pane.lo = lo; pane.hi = hi;
    pane.yOf = (v) => pane.y + pad + (hi - v) / (hi - lo) * (pane.h - 2 * pad);
    pane.vOf = (y) => hi - (y - pane.y - pad) / (pane.h - 2 * pad) * (hi - lo);
  }

  grid(pane, fmt) {
    const { ctx, col } = this;
    const paso = nice(pane.hi - pane.lo, Math.max(2, Math.round(pane.h / 58)));
    ctx.font = "10px 'JetBrains Mono', monospace"; ctx.textAlign = "left"; ctx.fillStyle = col.text; ctx.lineWidth = 1;
    for (let v = Math.ceil(pane.lo / paso) * paso; v <= pane.hi; v += paso) {
      const y = Math.round(pane.yOf(v)) + .5;
      ctx.strokeStyle = col.grid; ctx.beginPath(); ctx.moveTo(this.padL, y); ctx.lineTo(this.padL + this.plotW, y); ctx.stroke();
      this.axisLabels.push([fmt(v), y]);
    }
  }

  linea(pane, valores, color, i0, i1, ancho = 1.5, dash = null, escalon = false) {
    const { ctx } = this;
    ctx.strokeStyle = color; ctx.lineWidth = ancho; ctx.setLineDash(dash || []); ctx.beginPath();
    let abierto = false, yPrev = 0;
    for (let i = i0; i <= i1; i++) {
      const v = valores[i];
      if (v === null || v === undefined || !Number.isFinite(v)) { abierto = false; continue; }
      const x = this.xOf(i), y = pane.yOf(v);
      if (abierto) { if (escalon) ctx.lineTo(x, yPrev); ctx.lineTo(x, y); } else { ctx.moveTo(x, y); abierto = true; }
      yPrev = y;
    }
    ctx.stroke(); ctx.setLineDash([]);
  }

  drawPrice(pane, i0, i1) {
    const { ctx, col } = this;
    let lo = Infinity, hi = -Infinity;
    for (let i = i0; i <= i1; i++) { lo = Math.min(lo, this.l[i]); hi = Math.max(hi, this.hh[i]); }
    const sel = this.trades.find((t) => t.number === this.selected);
    if (sel) for (const v of [sel.stop, sel.takeProfit]) if (Number.isFinite(v) && v > lo - (hi - lo) && v < hi + (hi - lo)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    this.axisLabels = [];
    this.scale(pane, lo, hi, 8);
    this.grid(pane, (v) => f2.format(v));
    pane.labels = this.axisLabels;
    // velas
    const bw = this.plotW / (this.view.end - this.view.start);
    const cuerpo = Math.max(1, bw * .68);
    for (let i = i0; i <= i1; i++) {
      const sube = this.c[i] >= this.o[i];
      const color = sube ? col.green : col.red;
      const x = this.xOf(i);
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = Math.min(1.4, Math.max(.7, bw * .12));
      ctx.beginPath(); ctx.moveTo(x, pane.yOf(this.hh[i])); ctx.lineTo(x, pane.yOf(this.l[i])); ctx.stroke();
      if (bw >= 2.2) {
        const y1 = pane.yOf(Math.max(this.o[i], this.c[i])), y2 = pane.yOf(Math.min(this.o[i], this.c[i]));
        ctx.fillRect(x - cuerpo / 2, y1, cuerpo, Math.max(1, y2 - y1));
      }
    }
    // indicadores superpuestos
    this.overlays.forEach((s, k) => this.linea(pane, s.values, PALETA[k % PALETA.length], i0, i1, 1.4, null, /anterior/i.test(s.name)));
    this.drawTrades(pane, i0, i1, bw);
    this.legend(pane, this.overlays.map((s, k) => [s.name, PALETA[k % PALETA.length]]));
  }

  drawTrades(pane, i0, i1, bw) {
    const { ctx, col } = this;
    for (const t of this.trades) {
      if (t.end < i0 - 1 || t.signalIndex > i1 + 1) continue;
      const gana = t.pnl >= 0;
      const xe = this.xOf(t.start), xs = this.xOf(t.end);
      const ye = pane.yOf(t.entry), ys = pane.yOf(t.exit);
      const sel = t.number === this.selected;
      if (sel) {
        ctx.fillStyle = gana ? "#2ecc7114" : "#e74c3c14";
        ctx.fillRect(xe - bw / 2, pane.y, Math.max(2, xs - xe + bw), pane.h);
        for (const [v, c, etq] of [[t.stop, col.red, "Stop"], [t.takeProfit, col.green, "TP"]]) {
          if (!Number.isFinite(v)) continue;
          const y = pane.yOf(v);
          ctx.setLineDash([5, 4]); ctx.strokeStyle = c; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(xe - bw / 2, y); ctx.lineTo(xs + bw / 2, y); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = c; ctx.font = "10px 'JetBrains Mono', monospace"; ctx.textAlign = "left"; ctx.fillText(`${etq} ${f2.format(v)}`, xe + 4, y - 4);
        }
      }
      ctx.strokeStyle = gana ? col.green : col.red; ctx.lineWidth = sel ? 2 : 1.2; ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(xe, ye); ctx.lineTo(xs, ys); ctx.stroke(); ctx.setLineDash([]);
      // S: rombo ámbar bajo la vela de la señal
      const xsig = this.xOf(t.signalIndex), ysig = pane.yOf(this.l[t.signalIndex]) + 11;
      ctx.fillStyle = col.amber; ctx.beginPath();
      ctx.moveTo(xsig, ysig - 4.5); ctx.lineTo(xsig + 4.5, ysig); ctx.lineTo(xsig, ysig + 4.5); ctx.lineTo(xsig - 4.5, ysig); ctx.closePath(); ctx.fill();
      // E: triángulo verde en el precio de llenado
      ctx.fillStyle = col.green; ctx.strokeStyle = col.bg; ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(xe, ye - 5.5); ctx.lineTo(xe + 5, ye + 4); ctx.lineTo(xe - 5, ye + 4); ctx.closePath(); ctx.fill(); ctx.stroke();
      // X: aspa en el precio de salida
      ctx.strokeStyle = col.accent; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(xs - 4.5, ys - 4.5); ctx.lineTo(xs + 4.5, ys + 4.5); ctx.moveTo(xs + 4.5, ys - 4.5); ctx.lineTo(xs - 4.5, ys + 4.5); ctx.stroke();
      if (sel || bw > 9) {
        ctx.font = "10px 'JetBrains Mono', monospace"; ctx.textAlign = "center"; ctx.fillStyle = col.strong;
        ctx.fillText(`#${t.number}`, (xe + xs) / 2, Math.min(ye, ys) - 9);
      }
    }
  }

  legend(pane, items) {
    const { ctx } = this;
    ctx.font = "10px 'Segoe UI', sans-serif"; ctx.textAlign = "left";
    let x = this.padL + 8;
    const y = pane.y + 14;
    for (const [nombre, color] of items) {
      ctx.fillStyle = color; ctx.fillRect(x, y - 7, 10, 3);
      ctx.fillStyle = this.col.text; ctx.fillText(nombre, x + 14, y - 3);
      x += 14 + ctx.measureText(nombre).width + 14;
    }
  }

  drawPanel(pane, i0, i1) {
    let lo = Infinity, hi = -Infinity;
    for (const s of pane.series) for (let i = i0; i <= i1; i++) { const v = s.values[i]; if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
    const rsi = /^RSI/.test(pane.series[0].name);
    if (rsi) { lo = Math.min(lo, 20); hi = Math.max(hi, 80); }
    this.axisLabels = [];
    this.scale(pane, lo, hi, 6);
    this.grid(pane, (v) => (Math.abs(v) >= 100 ? f0 : f1).format(v));
    pane.labels = this.axisLabels;
    const { ctx, col } = this;
    const guias = rsi ? [30, 70] : /^ADX/.test(pane.series[0].name) ? [20] : /^MACD/.test(pane.series[0].name) ? [0] : [];
    for (const v of guias) {
      const y = pane.yOf(v);
      ctx.setLineDash([2, 4]); ctx.strokeStyle = "#8fa3bf66"; ctx.beginPath(); ctx.moveTo(this.padL, y); ctx.lineTo(this.padL + this.plotW, y); ctx.stroke(); ctx.setLineDash([]);
    }
    pane.series.forEach((s, k) => this.linea(pane, s.values, [col.accent, col.amber][k % 2], i0, i1, 1.4));
    this.legend(pane, pane.series.map((s, k) => [s.name, [col.accent, col.amber][k % 2]]));
  }

  drawEquity(pane, i0, i1) {
    const { ctx, col } = this;
    let lo = Infinity, hi = -Infinity;
    for (let i = i0; i <= i1; i++) { lo = Math.min(lo, this.equity[i]); hi = Math.max(hi, this.equity[i]); }
    lo = Math.min(lo, 10000); hi = Math.max(hi, 10000);
    this.axisLabels = [];
    this.scale(pane, lo, hi, 10);
    this.grid(pane, (v) => f0.format(v));
    pane.labels = this.axisLabels;
    const y0 = pane.yOf(10000);
    ctx.setLineDash([4, 4]); ctx.strokeStyle = "#8fa3bf88"; ctx.beginPath(); ctx.moveTo(this.padL, y0); ctx.lineTo(this.padL + this.plotW, y0); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(this.xOf(i0), y0);
    for (let i = i0; i <= i1; i++) ctx.lineTo(this.xOf(i), pane.yOf(this.equity[i]));
    ctx.lineTo(this.xOf(i1), y0); ctx.closePath(); ctx.fillStyle = "#4fc3f71a"; ctx.fill();
    this.linea(pane, this.equity, col.accent, i0, i1, 1.8);
    for (const t of this.trades) {
      if (t.end < i0 || t.end > i1) continue;
      ctx.fillStyle = t.pnl >= 0 ? col.green : col.red;
      ctx.beginPath(); ctx.arc(this.xOf(t.end), pane.yOf(this.equity[t.end]), 2.6, 0, Math.PI * 2); ctx.fill();
    }
    this.legend(pane, [["Capital (u.m.)", col.accent]]);
  }

  drawDd(pane, i0, i1) {
    const { ctx, col } = this;
    let lo = 0;
    for (let i = i0; i <= i1; i++) lo = Math.min(lo, this.dd[i]);
    this.axisLabels = [];
    this.scale(pane, Math.min(lo, -1), 0, 6);
    pane.hi = Math.max(pane.hi, .3);
    this.grid(pane, (v) => `${f1.format(v)} %`);
    pane.labels = this.axisLabels;
    const y0 = pane.yOf(0);
    ctx.beginPath(); ctx.moveTo(this.xOf(i0), y0);
    for (let i = i0; i <= i1; i++) ctx.lineTo(this.xOf(i), pane.yOf(this.dd[i]));
    ctx.lineTo(this.xOf(i1), y0); ctx.closePath(); ctx.fillStyle = "#e74c3c40"; ctx.fill();
    this.linea(pane, this.dd, col.red, i0, i1, 1.2);
    this.legend(pane, [["Drawdown", col.red]]);
  }

  drawTimeAxis() {
    const { ctx, col } = this;
    const baseY = this.panes[this.panes.length - 1].y + this.panes[this.panes.length - 1].h;
    ctx.font = "10px 'JetBrains Mono', monospace"; ctx.fillStyle = col.text; ctx.textAlign = "center";
    const span = this.view.end - this.view.start;
    const barras = Math.max(1, Math.round(110 / (this.plotW / span)));
    const salto = [1, 2, 3, 4, 6, 8, 12, 24, 48, 72, 120, 240, 480].find((s) => s >= barras) || 480;
    let ultimo = -1e9;
    for (let i = Math.max(0, Math.ceil(this.view.start)); i < Math.min(this.n, this.view.end); i++) {
      if (i % salto !== 0) continue;
      const x = this.xOf(i);
      if (x < this.padL + 18 || x > this.padL + this.plotW - 18 || x - ultimo < 70) continue;
      const d = new Date(this.times[i]);
      ctx.fillText(salto >= 24 ? diaMes.format(d) : `${diaMes.format(d)} ${hora.format(d)}`, x, baseY + 15);
      ctx.strokeStyle = col.grid; ctx.beginPath(); ctx.moveTo(x + .5, baseY); ctx.lineTo(x + .5, baseY + 4); ctx.stroke();
      ultimo = x;
    }
    ctx.textAlign = "left"; ctx.fillStyle = col.text;
    for (const pane of this.panes) for (const [txt, y] of pane.labels || []) ctx.fillText(txt, this.padL + this.plotW + 6, y + 3);
  }

  // ---------------------------------------------------------------- cruceta
  drawCross() {
    const c = this.cross;
    if (!c) return;
    const { ctx, col } = this;
    const i = clamp(Math.round(c.i), 0, this.n - 1);
    const x = this.xOf(i);
    const ultimo = this.panes[this.panes.length - 1];
    ctx.strokeStyle = "#cfe3ff88"; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(Math.round(x) + .5, this.panes[0].y); ctx.lineTo(Math.round(x) + .5, ultimo.y + ultimo.h); ctx.stroke();
    const pane = this.panes.find((p) => c.y >= p.y && c.y <= p.y + p.h);
    if (pane) {
      ctx.beginPath(); ctx.moveTo(this.padL, Math.round(c.y) + .5); ctx.lineTo(this.padL + this.plotW, Math.round(c.y) + .5); ctx.stroke();
    }
    ctx.setLineDash([]);
    const etiqueta = (txt, ax, ay, ancho) => {
      ctx.font = "10px 'JetBrains Mono', monospace";
      const w = ancho || ctx.measureText(txt).width + 12;
      ctx.fillStyle = "#cfe3ff"; ctx.fillRect(ax, ay - 9, w, 18);
      ctx.fillStyle = "#0a1020"; ctx.textAlign = "left"; ctx.fillText(txt, ax + 6, ay + 4);
    };
    if (pane && pane.vOf) {
      const v = pane.vOf(c.y);
      const txt = pane.type === "dd" ? `${f1.format(v)} %` : pane.type === "equity" ? f0.format(v) : pane.type === "panel" ? f1.format(v) : f2.format(v);
      etiqueta(txt, this.padL + this.plotW + 1, c.y, this.padR - 2);
    }
    const hx = fecha.format(new Date(this.times[i]));
    ctx.font = "10px 'JetBrains Mono', monospace";
    const w = ctx.measureText(hx).width + 12;
    etiqueta(hx, clamp(x - w / 2, this.padL, this.padL + this.plotW - w), ultimo.y + ultimo.h + 11, w);
    this.showTip(i, x, c.y);
  }

  showTip(i, x, y) {
    const filas = [`<b>V${f0.format(i + 1)}</b> · ${fecha.format(new Date(this.times[i]))} UTC`];
    if (this.mode === "chart") {
      filas.push(`<span>A ${f2.format(this.o[i])} · M ${f2.format(this.hh[i])} · m ${f2.format(this.l[i])} · C <b>${f2.format(this.c[i])}</b></span>`);
      const ch = ((this.c[i] / (i ? this.c[i - 1] : this.o[i]) - 1) * 100);
      filas.push(`<span class="${ch >= 0 ? "tc-up" : "tc-down"}">${ch >= 0 ? "+" : "−"}${f2.format(Math.abs(ch))} % vs. cierre anterior</span>`);
      for (const s of this.overlays) if (Number.isFinite(s.values[i])) filas.push(`<span>${s.name}: <b>${f2.format(s.values[i])}</b></span>`);
      for (const g of this.panelDefs) for (const s of g) if (Number.isFinite(s.values[i])) filas.push(`<span>${s.name}: <b>${f2.format(s.values[i])}</b></span>`);
    } else {
      filas.push(`<span>Capital: <b>${f2.format(this.equity[i])}</b> u.m.</span>`, `<span>Drawdown: <b>${f2.format(this.dd[i])} %</b></span>`);
    }
    const ev = this.byBar.get(i);
    if (ev) filas.push(`<span class="tc-ev">${ev.map((e) => ({ S: "Señal", E: "Entrada", X: "Salida" }[e[0]] + " op. " + e.slice(1))).join(" · ")}</span>`);
    this.tip.innerHTML = filas.join("");
    this.tip.hidden = false;
    const ancho = this.tip.offsetWidth;
    const izq = x + 16 + ancho > this.padL + this.plotW ? x - 16 - ancho : x + 16;
    this.tip.style.left = `${Math.max(4, izq)}px`;
    this.tip.style.top = `${clamp(y - 20, 4, Math.max(4, this.h - this.tip.offsetHeight - 30))}px`;
  }

  hideTip() { this.tip.hidden = true; }

  // ---------------------------------------------------------------- vista general
  drawOverview() {
    const { octx: c, col } = this;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, 46);
    c.fillStyle = "#0d1527"; c.fillRect(this.padL, 2, this.plotW, 40);
    const serie = this.mode === "equity" ? this.equity : this.c;
    let lo = Infinity, hi = -Infinity;
    for (const v of serie) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    const x = (i) => this.padL + i / (this.n - 1) * this.plotW;
    const y = (v) => 6 + (hi - v) / (hi - lo || 1) * 32;
    c.strokeStyle = col.accent; c.lineWidth = 1; c.beginPath();
    const paso = Math.max(1, Math.floor(this.n / this.plotW));
    for (let i = 0; i < this.n; i += paso) (i ? c.lineTo(x(i), y(serie[i])) : c.moveTo(x(i), y(serie[i])));
    c.stroke();
    for (const t of this.trades) {
      c.fillStyle = t.pnl >= 0 ? col.green : col.red;
      c.fillRect(x(t.end) - .75, t.pnl >= 0 ? 34 : 38, 1.5, 4);
    }
    const a = this.padL + this.view.start / this.n * this.plotW, b = this.padL + this.view.end / this.n * this.plotW;
    c.fillStyle = "#4fc3f722"; c.fillRect(a, 2, Math.max(4, b - a), 40);
    c.strokeStyle = col.accent; c.lineWidth = 1.2; c.strokeRect(a + .5, 2.5, Math.max(4, b - a) - 1, 39);
  }

  // ---------------------------------------------------------------- interacción
  bind() {
    const cv = this.canvas, ov = this.over;
    const local = (e, el) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const zoom = (factor, centro) => {
      const span = this.view.end - this.view.start;
      const nuevo = clamp(span * factor, Math.min(MIN_VELAS, this.n), this.n);
      const frac = (centro - this.view.start) / span;
      this.view = { start: centro - frac * nuevo, end: centro + (1 - frac) * nuevo };
      this.clampView(); this.redraw();
    };
    const mover = (barras) => { this.view = { start: this.view.start + barras, end: this.view.end + barras }; this.clampView(); this.redraw(); };
    this.zoom = zoom; this.mover = mover;

    this.root.querySelector(".tc-buttons").addEventListener("click", (e) => {
      const b = e.target.closest("[data-tc]");
      if (!b) return;
      const span = this.view.end - this.view.start, centro = (this.view.start + this.view.end) / 2;
      ({ izq: () => mover(-span * .25), der: () => mover(span * .25), menos: () => zoom(1.6, centro), mas: () => zoom(1 / 1.6, centro),
        todo: () => this.verTodo(), inicio: () => { this.selected = null; this.resetView(); this.redraw(); } })[b.dataset.tc]();
    });

    cv.addEventListener("pointerdown", (e) => {
      cv.setPointerCapture(e.pointerId);
      const [x, y] = local(e, cv);
      this.pointers.set(e.pointerId, { x, y });
      this.drag = { x, y, start: this.view.start, end: this.view.end, mov: false, pinch: null };
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        this.drag.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), span: this.view.end - this.view.start, centro: this.iOf((a.x + b.x) / 2) };
      }
      cv.focus({ preventScroll: true });
    });
    cv.addEventListener("pointermove", (e) => {
      const [x, y] = local(e, cv);
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x, y });
      if (this.drag && this.drag.pinch && this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        const span = clamp(this.drag.pinch.span * this.drag.pinch.d / d, Math.min(MIN_VELAS, this.n), this.n);
        this.view = { start: this.drag.pinch.centro - span / 2, end: this.drag.pinch.centro + span / 2 };
        this.clampView(); this.redraw(); return;
      }
      if (this.drag && this.pointers.size === 1) {
        const dx = x - this.drag.x;
        if (Math.abs(dx) > 3 || Math.abs(y - this.drag.y) > 3) this.drag.mov = true;
        if (this.drag.mov) {
          const barras = dx / this.plotW * (this.drag.end - this.drag.start);
          this.view = { start: this.drag.start - barras, end: this.drag.end - barras };
          this.clampView();
          cv.classList.add("tc-grabbing");
        }
      }
      this.cross = e.pointerType === "touch" && this.drag && this.drag.mov ? null : { i: this.iOf(x), x, y };
      if (!this.cross) this.hideTip();
      this.redraw();
    });
    const soltar = (e) => {
      const [x] = local(e, cv);
      const click = this.drag && !this.drag.mov && this.pointers.size === 1;
      this.pointers.delete(e.pointerId);
      cv.classList.remove("tc-grabbing");
      if (click) {
        const i = Math.round(this.iOf(x));
        const t = this.trades.find((tr) => i >= tr.signalIndex && i <= tr.end);
        if (t) { this.onTradeClick(t.number); }
      }
      if (this.pointers.size === 0) this.drag = null;
      else this.drag = { ...this.drag, pinch: null, mov: true };
    };
    cv.addEventListener("pointerup", soltar);
    cv.addEventListener("pointercancel", soltar);
    cv.addEventListener("pointerleave", (e) => { if (e.pointerType !== "touch") { this.cross = null; this.hideTip(); this.redraw(); } });
    cv.addEventListener("dblclick", (e) => { const [x] = local(e, cv); zoom(1 / 2, this.iOf(x)); });
    cv.addEventListener("wheel", (e) => {
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); const [x] = local(e, cv); zoom(e.deltaY > 0 ? 1.18 : 1 / 1.18, this.iOf(x)); }
      else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); mover(e.deltaX / this.plotW * (this.view.end - this.view.start)); }
    }, { passive: false });
    cv.addEventListener("keydown", (e) => {
      const span = this.view.end - this.view.start, centro = (this.view.start + this.view.end) / 2;
      const acciones = { ArrowLeft: () => mover(-span * .1), ArrowRight: () => mover(span * .1), "+": () => zoom(1 / 1.3, centro), "=": () => zoom(1 / 1.3, centro),
        "-": () => zoom(1.3, centro), Home: () => this.verTodo(), End: () => { this.selected = null; this.resetView(); this.redraw(); } };
      if (acciones[e.key]) { e.preventDefault(); acciones[e.key](); }
    });

    let arrastraVista = null;
    ov.addEventListener("pointerdown", (e) => {
      ov.setPointerCapture(e.pointerId);
      const [x] = local(e, ov);
      const a = this.padL + this.view.start / this.n * this.plotW, b = this.padL + this.view.end / this.n * this.plotW;
      const span = this.view.end - this.view.start;
      if (x < a || x > b) { const c = (x - this.padL) / this.plotW * this.n; this.view = { start: c - span / 2, end: c + span / 2 }; this.clampView(); this.redraw(); }
      arrastraVista = { x, start: this.view.start, span: this.view.end - this.view.start };
    });
    ov.addEventListener("pointermove", (e) => {
      if (!arrastraVista) return;
      const [x] = local(e, ov);
      const start = arrastraVista.start + (x - arrastraVista.x) / this.plotW * this.n;
      this.view = { start, end: start + arrastraVista.span }; this.clampView(); this.redraw();
    });
    ov.addEventListener("pointerup", () => { arrastraVista = null; });
    ov.addEventListener("pointercancel", () => { arrastraVista = null; });
  }
}
