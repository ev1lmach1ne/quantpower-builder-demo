// Reloj de desarrollo: días y horas desde que se empezó a desarrollar QuantPower.
const INICIO = Date.parse("2026-06-18T16:16:09+02:00");

export function initReloj() {
  const raiz = document.getElementById("reloj-desarrollo");
  if (!raiz) return;
  const dias = raiz.querySelector('[data-reloj="dias"]');
  const horas = raiz.querySelector('[data-reloj="horas"]');
  const pinta = () => {
    const h = Math.max(0, Math.floor((Date.now() - INICIO) / 3600000));
    dias.textContent = Math.floor(h / 24);
    horas.textContent = h % 24;
  };
  pinta();
  setInterval(pinta, 60000);
}
