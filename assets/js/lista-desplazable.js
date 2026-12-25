// Lista larga dentro de una caja de altura fija: se desplaza por dentro, también
// con el teclado, y se difumina abajo mientras quede algo por ver.
export function listaDesplazable(list, label) {
  list.classList.add("is-scrollable");
  const update = () => {
    const overflows = list.scrollHeight > list.clientHeight + 1;
    list.classList.toggle("has-more", overflows && list.scrollTop + list.clientHeight < list.scrollHeight - 2);
    if (overflows) {
      list.tabIndex = 0;
      list.setAttribute("aria-label", label);
    } else {
      list.removeAttribute("tabindex");
    }
  };
  list.addEventListener("scroll", update, { passive: true });
  // al cambiar de ancho o de programa (la caja oculta mide 0) cambia lo que cabe
  if ("ResizeObserver" in window) new ResizeObserver(update).observe(list);
  update();
}
