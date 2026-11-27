// Calculadora del artículo «Cómo usar el criterio de Kelly para calcular el tamaño de cada operación»:
// unidades (acciones o contratos) para un capital, una distancia de stop, un
// valor del punto por unidad y una fracción de Kelly.
const usd = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
const pct = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const veces = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const entero = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

function init() {
  const form = document.getElementById("kelly-calc");
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  const leer = (id) => Number(String($(id).value).replace(",", "."));

  function valorPunto() {
    const otro = $("kc-preset").value === "otro";
    $("kc-pv-label").hidden = !otro;
    return otro ? leer("kc-pv") : Number($("kc-preset").value);
  }

  function calcular() {
    const capital = leer("kc-capital");
    const stop = leer("kc-stop");
    const pv = valorPunto();
    const kelly = leer("kc-kelly") / 100;
    const frac = Number($("kc-frac").value);
    const msg = $("kc-msg");
    if (!(capital > 0 && stop > 0 && pv > 0 && kelly > 0)) {
      msg.textContent = "Introduce valores mayores que cero.";
      return;
    }
    const objetivo = kelly * frac;
    const presupuesto = capital * objetivo;
    const riesgoUnidad = stop * pv;
    const n = Math.floor(presupuesto / riesgoUnidad);
    const real = n * riesgoUnidad;
    $("kc-budget").textContent = `${usd.format(presupuesto)} $`;
    $("kc-budget-pct").textContent = `${pct.format(objetivo * 100)} % del capital`;
    $("kc-unit").textContent = `${usd.format(riesgoUnidad)} $`;
    $("kc-unit-pct").textContent = `${pct.format(riesgoUnidad / capital * 100)} % del capital`;
    $("kc-n").textContent = `${usd.format(n)}`;
    $("kc-real").textContent = n ? `Riesgo real: ${usd.format(real)} $ (${pct.format(real / capital * 100)} %)` : "No cabe ninguna";
    $("kc-min").textContent = `${usd.format(riesgoUnidad / objetivo)} $`;
    if (n === 0) {
      msg.textContent = `Una sola unidad arriesga ${veces.format(riesgoUnidad / presupuesto)} veces lo que permite tu fracción de Kelly. Con esta cuenta y este stop, busca una unidad más pequeña o no tomes la operación.`;
    } else if (n < 5) {
      msg.textContent = `Con ${n === 1 ? "una sola unidad" : `solo ${n} unidades`}, el redondeo pesa: el riesgo real se queda en el ${entero.format(real / presupuesto * 100)} % del objetivo y cambiará mucho con el stop de cada operación. Una unidad más pequeña lo ajustaría mejor.`;
    } else {
      msg.textContent = `El riesgo real queda en el ${entero.format(real / presupuesto * 100)} % del objetivo, sin pasarlo.`;
    }
  }

  form.addEventListener("input", calcular);
  form.addEventListener("change", calcular);
  calcular();
}

init();
