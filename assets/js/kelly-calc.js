// Calculadora del artículo «El criterio de Kelly en el E-mini»: contratos del ES
// y del MES para un capital, una distancia de stop y una fracción de Kelly.
const PUNTO = { es: 50, mes: 5 };
const usd = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0, useGrouping: "always" });
const pct = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 2 });

function init() {
  const form = document.getElementById("kelly-calc");
  if (!form) return;
  const $ = (id) => document.getElementById(id);
  const leer = (id) => Number(String($(id).value).replace(",", "."));

  function calcular() {
    const capital = leer("kc-capital");
    const stop = leer("kc-stop");
    const kelly = leer("kc-kelly") / 100;
    const frac = Number($("kc-frac").value);
    const msg = $("kc-msg");
    if (!(capital > 0 && stop > 0 && kelly > 0)) {
      msg.textContent = "Introduce un capital, una distancia de stop y una Kelly mayores que cero.";
      return;
    }
    const objetivo = kelly * frac;
    const presupuesto = capital * objetivo;
    const riesgoEs = stop * PUNTO.es;
    const riesgoMes = stop * PUNTO.mes;
    const es = Math.floor(presupuesto / riesgoEs);
    const mes = Math.floor(presupuesto / riesgoMes);
    $("kc-budget").textContent = `${usd.format(presupuesto)} $`;
    $("kc-budget-pct").textContent = `${pct.format(objetivo * 100)} % del capital`;
    $("kc-es").textContent = `${es} contrato${es === 1 ? "" : "s"}`;
    $("kc-es-real").textContent = es ? `Riesgo real: ${usd.format(es * riesgoEs)} $ (${pct.format(es * riesgoEs / capital * 100)} %)` : `1 contrato arriesgaría ${usd.format(riesgoEs)} $ (${pct.format(riesgoEs / capital * 100)} %)`;
    $("kc-mes").textContent = `${mes} contrato${mes === 1 ? "" : "s"}`;
    $("kc-mes-real").textContent = mes ? `Riesgo real: ${usd.format(mes * riesgoMes)} $ (${pct.format(mes * riesgoMes / capital * 100)} %)` : `1 contrato arriesgaría ${usd.format(riesgoMes)} $`;
    $("kc-min").textContent = `${usd.format(riesgoEs / objetivo)} $`;
    if (es === 0 && mes === 0) msg.textContent = "Ni siquiera un micro cabe en esta fracción de Kelly: con este stop, la operación es demasiado grande para la cuenta.";
    else if (es === 0) msg.textContent = `El ES no cabe: un contrato supone ${pct.format(riesgoEs / presupuesto)} veces el riesgo buscado. Con micros te quedas por debajo del objetivo.`;
    else msg.textContent = `Con ${es} ES más ${mes - es * 10} MES llegarías a ${mes} micros equivalentes sin pasar del objetivo.`;
  }

  form.addEventListener("input", calcular);
  form.addEventListener("change", calcular);
  calcular();
}

init();
