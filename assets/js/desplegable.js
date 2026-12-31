// Desplegable con estilo propio sobre un <select> nativo.
// El <select> sigue siendo la fuente de verdad: releases.js y descargas.js
// rellenan sus opciones y escuchan su evento "change". Aquí solo se dibuja
// un botón y una lista (role="listbox") que reflejan y cambian ese <select>.
// Los textos «v0.8.2 · Última Versión · Alpha» se separan en versión y etiquetas.

let counter = 0;

function parts(text) {
  const [main, ...tags] = String(text).split(" · ");
  return { main: main.trim(), tags: tags.map((tag) => tag.trim()).filter(Boolean) };
}

function fill(target, text) {
  const { main, tags } = parts(text);
  const name = document.createElement("span");
  name.className = "qp-select-main";
  name.textContent = main;
  target.replaceChildren(name, ...tags.map((tag) => {
    const badge = document.createElement("span");
    badge.className = `qp-select-tag${/última/i.test(tag) ? " is-latest" : ""}${/próximamente|pendiente/i.test(tag) ? " is-soon" : ""}${/^beta$/i.test(tag) ? " is-beta" : ""}`;
    badge.textContent = tag;
    return badge;
  }));
}

export function enhanceSelect(select) {
  if (!select || select.dataset.qpEnhanced) return;
  select.dataset.qpEnhanced = "true";
  const id = `qp-select-${++counter}`;
  const wrap = document.createElement("div");
  wrap.className = "qp-select";
  const button = document.createElement("button");
  button.type = "button";
  button.className = "qp-select-button";
  button.setAttribute("aria-haspopup", "listbox");
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", `${id}-list`);
  const value = document.createElement("span");
  value.className = "qp-select-value";
  const chevron = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  chevron.setAttribute("class", "icon qp-select-chevron");
  chevron.setAttribute("viewBox", "0 0 24 24");
  chevron.setAttribute("aria-hidden", "true");
  chevron.innerHTML = '<path d="m6 9 6 6 6-6"/>';
  button.append(value, chevron);
  const list = document.createElement("ul");
  list.id = `${id}-list`;
  list.className = "qp-select-list";
  list.setAttribute("role", "listbox");
  list.tabIndex = -1;
  list.hidden = true;
  wrap.append(button, list);
  select.after(wrap);
  select.classList.add("qp-select-native");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  const label = select.closest("label");
  if (label) {
    const labelId = `${id}-label`;
    label.id = label.id || labelId;
    button.setAttribute("aria-labelledby", `${label.id} ${id}-button`);
    list.setAttribute("aria-labelledby", label.id);
    // Clic en el texto de la etiqueta: abre el desplegable, no el <select> oculto.
    label.addEventListener("click", (event) => {
      if (!wrap.contains(event.target)) { event.preventDefault(); button.focus(); }
    });
  }
  button.id = `${id}-button`;
  const describedBy = select.getAttribute("aria-describedby");
  if (describedBy) button.setAttribute("aria-describedby", describedBy);

  let active = -1;
  const items = () => [...list.children];

  function render() {
    const options = [...select.options];
    list.replaceChildren(...options.map((option, index) => {
      const item = document.createElement("li");
      item.id = `${id}-option-${index}`;
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(option.selected));
      item.dataset.value = option.value;
      fill(item, option.textContent);
      item.addEventListener("click", () => choose(index));
      item.addEventListener("mousemove", () => highlight(index));
      return item;
    }));
    const selected = select.options[select.selectedIndex];
    fill(value, selected ? selected.textContent : "");
    button.disabled = select.disabled || !options.length;
  }

  function highlight(index) {
    const all = items();
    if (!all.length) return;
    active = Math.max(0, Math.min(index, all.length - 1));
    all.forEach((item, i) => item.classList.toggle("is-active", i === active));
    list.setAttribute("aria-activedescendant", all[active].id);
    all[active].scrollIntoView({ block: "nearest" });
  }

  function open() {
    if (button.disabled) return;
    list.hidden = false;
    wrap.classList.add("is-open");
    button.setAttribute("aria-expanded", "true");
    highlight(select.selectedIndex);
    list.focus({ preventScroll: true });
  }

  function close(focusButton = true) {
    list.hidden = true;
    wrap.classList.remove("is-open");
    button.setAttribute("aria-expanded", "false");
    if (focusButton) button.focus({ preventScroll: true });
  }

  function choose(index) {
    const option = select.options[index];
    if (option && select.selectedIndex !== index) {
      select.selectedIndex = index;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    render();
    close();
  }

  button.addEventListener("click", () => (list.hidden ? open() : close()));
  button.addEventListener("keydown", (event) => {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) { event.preventDefault(); open(); }
  });
  list.addEventListener("keydown", (event) => {
    const keys = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: items().length - 1 };
    if (event.key in keys) { event.preventDefault(); highlight(keys[event.key]); }
    else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); choose(active); }
    else if (event.key === "Escape" || event.key === "Tab") { if (event.key === "Escape") event.preventDefault(); close(event.key === "Escape"); }
  });
  document.addEventListener("click", (event) => { if (!list.hidden && !wrap.contains(event.target)) close(false); });
  select.addEventListener("change", render);
  new MutationObserver(render).observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "selected"] });
  render();
}
