// Panel de precios: cambia el periodo mostrado en las tarjetas Pro, Ultra y Live
// y actualiza el enlace de contratación de cada tarjeta.
// Los importes viven en los atributos data-price-* de cada tarjeta del HTML;
// una tarjeta sin importe para un periodo muestra «Precio por anunciar».
// El ahorro se calcula siempre frente a pagar el plan mensual el mismo tiempo.

const PERIODS = {
  mensual: { suffix: "/ mes", months: 1 },
  trimestral: { suffix: "/ trimestre", months: 3 },
  anual: { suffix: "/ año", months: 12 },
  lifetime: { suffix: "pago único · acceso de por vida", months: 0 },
};

const money = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

function priceOf(card, period) {
  const raw = card.dataset[`price${period[0].toUpperCase()}${period.slice(1)}`];
  const price = raw ? Number(raw) : NaN;
  return Number.isFinite(price) ? price : null;
}

function regularOf(card, period) {
  const raw = card.dataset[`regular${period[0].toUpperCase()}${period.slice(1)}`];
  const price = raw ? Number(raw) : NaN;
  return Number.isFinite(price) ? price : null;
}

// Ahorro de un periodo frente a pagar mes a mes: { amount, percent } o null.
function savingOf(card, period) {
  const monthly = priceOf(card, "mensual");
  const price = priceOf(card, period);
  const months = PERIODS[period].months;
  if (monthly === null || price === null || months < 2) return null;
  const amount = monthly * months - price;
  if (amount <= 0) return null;
  return { amount, percent: Math.round((amount / (monthly * months)) * 100) };
}

function savingText(card, period) {
  const monthly = priceOf(card, "mensual");
  const price = priceOf(card, period);
  if (period === "mensual") {
    const annual = savingOf(card, "anual");
    return annual ? `Con el plan anual ahorras ${money.format(annual.amount)} $ al año (${annual.percent} %).` : "";
  }
  if (period === "lifetime") {
    return monthly && price ? `Se amortiza en ${Math.ceil(price / monthly)} meses frente al plan mensual.` : "";
  }
  const saving = savingOf(card, period);
  if (!saving) return "";
  const per = period === "anual" ? " al año" : " por trimestre";
  return `Ahorras ${money.format(saving.amount)} $${per} (${saving.percent} %) frente a pagar mes a mes.`;
}

function ensureSavingNode(card) {
  let node = card.querySelector("[data-pricing-saving]");
  if (!node) {
    node = document.createElement("span");
    node.className = "pricing-saving";
    node.dataset.pricingSaving = "";
    card.querySelector("[data-pricing-equivalent]").after(node);
  }
  return node;
}

// Insignia en los botones de periodo con el mayor ahorro entre las tarjetas.
function addPeriodBadges(section) {
  const cards = [...section.querySelectorAll("[data-pricing-card]")];
  section.querySelectorAll("[data-pricing-period]").forEach((button) => {
    const percents = cards.map((card) => savingOf(card, button.dataset.pricingPeriod)?.percent ?? 0);
    const best = Math.max(0, ...percents);
    if (!best || button.querySelector(".pricing-badge")) return;
    const badge = document.createElement("span");
    badge.className = "pricing-badge";
    badge.textContent = `−${best} %`;
    badge.setAttribute("aria-label", `ahorra hasta un ${best} %`);
    button.append(badge);
  });
}

function render(section, period) {
  const info = PERIODS[period];
  section.querySelectorAll("[data-pricing-period]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.pricingPeriod === period));
  });
  section.querySelectorAll("[data-pricing-card]").forEach((card) => {
    const amount = card.querySelector(".pricing-amount");
    const value = card.querySelector("[data-pricing-value]");
    const suffix = card.querySelector("[data-pricing-suffix]");
    const equivalent = card.querySelector("[data-pricing-equivalent]");
    const saving = ensureSavingNode(card);
    const cta = card.querySelector("[data-pricing-cta]");
    if (cta) {
      cta.href = `./cuenta/?plan=${encodeURIComponent(card.dataset.pricingCard)}&periodo=${encodeURIComponent(period)}`;
      const texto = cta.querySelector("[data-pricing-cta-text]");
      if (texto) texto.textContent = period === "lifetime" ? "Comprar lifetime" : "Suscribirse";
    }
    const price = priceOf(card, period);
    const regular = regularOf(card, period);
    const before = card.querySelector("[data-pricing-before]");
    const discount = card.querySelector(".pricing-discount");
    if (discount) discount.hidden = regular === null;
    if (before) before.textContent = regular === null ? "" : `${money.format(regular)} $`;
    if (price === null) {
      amount.classList.add("is-pending");
      value.textContent = "Precio por anunciar";
      suffix.textContent = "";
      equivalent.textContent = "";
      saving.textContent = "";
      return;
    }
    amount.classList.remove("is-pending");
    value.textContent = `${money.format(price)} $`;
    suffix.textContent = info.suffix;
    equivalent.textContent = info.months > 1
      ? `Equivale a ${money.format(Math.round((price / info.months) * 100) / 100)} $ al mes`
      : "";
    saving.textContent = savingText(card, period);
    saving.classList.toggle("is-hint", period === "mensual");
  });
}

// Fin del descuento de bienvenida: 31 de enero de 2027 a las 24:00 (península). El servidor de
// licencias cambia lo que cobra en ese mismo instante (servidor_licencias/oferta.py).
const FIN_BIENVENIDA = 1801436400;

function quitarBienvenida(section) {
  section.querySelectorAll("[data-pricing-card]").forEach((card) => {
    for (const period of Object.keys(PERIODS)) {
      const key = `${period[0].toUpperCase()}${period.slice(1)}`;
      if (card.dataset[`regular${key}`]) card.dataset[`price${key}`] = card.dataset[`regular${key}`];
      delete card.dataset[`regular${key}`];
    }
  });
  section.querySelectorAll("[data-bienvenida]").forEach((nodo) => {
    if (nodo.dataset.bienvenida) nodo.textContent = nodo.dataset.bienvenida; else nodo.remove();
  });
}

export function initPricing() {
  const section = document.getElementById("precios");
  if (!section) return;
  if (Date.now() / 1000 >= FIN_BIENVENIDA) quitarBienvenida(section);
  addPeriodBadges(section);
  section.querySelectorAll("[data-pricing-period]").forEach((button) => {
    button.addEventListener("click", () => render(section, button.dataset.pricingPeriod));
  });
  render(section, "mensual");
}

initPricing();
