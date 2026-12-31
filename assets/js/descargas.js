// Zona de descargas: elegir entre Quant Power Builder y Quant Power Manager.
// El Builder sigue con releases.js; el Manager toma sus versiones y cambios
// de la clave "manager" de content/site.json. Mientras una versión no tenga
// downloadUrl (ZIP publicado en GitHub), el botón queda como «Descarga próximamente».

import { enhanceSelect } from "./desplegable.js?v=20261231-beta2";
import { listaDesplazable } from "./lista-desplazable.js";

const dateFormat = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function trustedDownload(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "github.com" && url.pathname.startsWith("/ev1lmach1ne/")
      && url.pathname.includes("/releases/download/") ? url.href : null;
  } catch { return null; }
}

function normalize(version) {
  if (!version || typeof version.version !== "string") return null;
  return {
    version: version.version,
    publishedAt: version.publishedAt || "",
    downloadUrl: trustedDownload(version.downloadUrl || ""),
    changes: Array.isArray(version.changes) ? version.changes.filter((item) => item && item.title) : [],
  };
}

// Caja de cambios del Manager en la columna izquierda, junto a la del Builder.
function changesBox() {
  let box = document.getElementById("manager-changes");
  if (box) return box;
  box = document.createElement("div");
  box.id = "manager-changes";
  box.className = "release-highlights manager-changes";
  box.hidden = true;
  const anchor = document.getElementById("release-highlights");
  if (anchor) anchor.after(box);
  return box;
}

function renderChanges(box, release) {
  box.replaceChildren();
  box.dataset.empty = String(!release.changes.length);
  if (box.closest(".download-panel")?.dataset.product === "manager") box.hidden = !release.changes.length;
  if (!release.changes.length) return;
  const title = document.createElement("strong");
  title.textContent = `Novedades de la ${release.version}`;
  const list = document.createElement("ul");
  for (const item of release.changes) {
    const li = document.createElement("li");
    const name = document.createElement("b");
    name.textContent = item.title;
    li.append(name);
    if (item.text) li.append(` — ${item.text}`);
    list.append(li);
  }
  box.append(title, list);
  listaDesplazable(list, title.textContent);
}

function showRelease(release, latest) {
  document.getElementById("manager-version").textContent = release.version;
  const date = new Date(release.publishedAt);
  document.getElementById("manager-date").textContent = Number.isNaN(date.getTime()) ? "—" : dateFormat.format(date);
  document.getElementById("manager-state").textContent = release.downloadUrl ? "Disponible" : "Próximamente";
  document.getElementById("manager-status").textContent = `Beta · ${latest ? "Última versión" : "Versión anterior"} del dashboard de monitorización de sistemas.`;
  renderChanges(changesBox(), release);
  const button = document.getElementById("manager-download-button");
  const label = button.querySelector("span");
  const icon = button.querySelector("use");
  const note = document.getElementById("manager-note");
  if (release.downloadUrl) {
    button.href = release.downloadUrl;
    button.removeAttribute("aria-disabled");
    button.setAttribute("download", "QuantPowerManager_Windows_x64.zip");
    label.textContent = "Descargar la beta del Manager";
    icon.setAttribute("href", "#i-download");
    note.textContent = "Beta del Manager · Descarga directa desde GitHub Releases. Usa la misma cuenta que el Builder.";
  } else {
    button.removeAttribute("href");
    button.removeAttribute("download");
    button.setAttribute("aria-disabled", "true");
    label.textContent = "Beta próximamente";
    icon.setAttribute("href", "#i-clock");
    note.textContent = "La beta del Manager para Windows se publicará aquí. Usa la misma cuenta que el Builder.";
  }
}

// Textos de la columna izquierda para cada programa (el del Builder es el del HTML).
function swapCopy(panel, product, original) {
  const copy = panel.querySelector(".download-copy");
  const heading = copy?.querySelector("h2");
  const lead = copy?.querySelector("p");
  const title = panel.querySelector(".download-card .mini-panel-title > span");
  if (!heading || !lead) return;
  if (product === "manager") {
    const accent = document.createElement("span");
    accent.className = "text-accent manager-accent";
    accent.textContent = "Quant Power Manager.";
    heading.replaceChildren("Monitoriza tus sistemas.", document.createElement("br"), accent);
    lead.textContent = "Beta del dashboard que pone en vivo, en modo sombra, los sistemas que construyes con el Builder: cuentas, carteras y viabilidad de cada sistema.";
    if (title) title.textContent = "BETA · QUANT POWER MANAGER";
  } else {
    heading.replaceChildren(...original.heading.map((node) => node.cloneNode(true)));
    lead.textContent = original.lead;
    if (title) title.textContent = original.title;
  }
}

export async function initProductDownloads() {
  const picker = document.getElementById("download-product");
  const block = document.getElementById("manager-download");
  const panel = picker?.closest(".download-panel");
  if (!picker || !block || !panel) return;
  const buttons = [...picker.querySelectorAll("[data-product]")];
  const card = panel.querySelector(".download-card");
  const copy = panel.querySelector(".download-copy");
  const original = {
    heading: [...(copy?.querySelector("h2")?.childNodes || [])].map((node) => node.cloneNode(true)),
    lead: copy?.querySelector("p")?.textContent || "",
    title: panel.querySelector(".download-card .mini-panel-title > span")?.textContent || "",
  };

  const versionPicker = document.getElementById("manager-version-select");
  enhanceSelect(document.getElementById("release-version-select"));
  enhanceSelect(versionPicker);
  let releases = [];
  try {
    const response = await fetch(new URL("../../content/site.json", import.meta.url), { signal: AbortSignal.timeout(8000) });
    const config = response.ok ? await response.json() : {};
    releases = (config.manager?.versions || []).map(normalize).filter(Boolean);
  } catch { releases = []; }

  if (releases.length) {
    versionPicker.replaceChildren(...releases.map((release, index) => {
      const option = new Option(`${release.version}${index === 0 ? " · Última Versión" : ""}${release.downloadUrl ? "" : " · Próximamente"}`, release.version);
      option.selected = index === 0;
      return option;
    }));
    document.getElementById("manager-version-help").textContent = `${releases.length} versiones · la última aparece seleccionada.`;
    showRelease(releases[0], true);
  } else {
    versionPicker.replaceChildren(new Option("Versiones no disponibles", "", true, true));
    versionPicker.disabled = true;
  }
  versionPicker.addEventListener("change", () => {
    const index = releases.findIndex((release) => release.version === versionPicker.value);
    if (index >= 0) showRelease(releases[index], index === 0);
  });
  document.getElementById("manager-download-button").addEventListener("click", (event) => {
    if (event.currentTarget.getAttribute("aria-disabled") === "true") event.preventDefault();
  });

  const apply = (product) => {
    // Al pasar al Manager se fija la altura que tenía el Builder: el panel no crece.
    if (product === "manager" && panel.dataset.product !== "manager") {
      card.style.minHeight = `${card.offsetHeight}px`;
      panel.style.minHeight = `${panel.offsetHeight}px`;
    }
    if (product === "builder") { card.style.minHeight = ""; panel.style.minHeight = ""; }
    if (panel.dataset.product && panel.dataset.product !== product) {
      // Reinicia la entrada suave del contenido; el color lo anima el CSS.
      panel.classList.remove("is-switching");
      void panel.offsetWidth;
      panel.classList.add("is-switching");
    }
    panel.dataset.product = product;
    block.hidden = product !== "manager";
    const box = changesBox();
    box.hidden = product !== "manager" || box.dataset.empty === "true";
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.product === product)));
    swapCopy(panel, product, original);
  };
  buttons.forEach((button) => button.addEventListener("click", () => apply(button.dataset.product)));
  apply("builder");
}

initProductDownloads();
