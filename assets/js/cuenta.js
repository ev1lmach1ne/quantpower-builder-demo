(() => {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = local ? 'http://127.0.0.1:8787' : 'https://api.quantpowerbuilder.com';
  const CLAVE_SESION = 'qp_cuenta';
  // Fecha de los textos legales aceptados en el alta (privacidad/términos).
  const VERSION_LEGAL = '2026-12-27';
  const $ = (id) => document.getElementById(id);
  const hashEntrada = new URLSearchParams(location.hash.slice(1));
  const paramsEntrada = new URLSearchParams(location.search);
  const retornoCheckout = paramsEntrada.get('checkout') || '';
  const retornoTarjeta = paramsEntrada.get('tarjeta') || '';
  const sessionTarjeta = paramsEntrada.get('session_id') || '';
  const rutaRetorno = (() => {
    const retorno = paramsEntrada.get('return');
    if (!retorno) return '';
    try {
      const destino = new URL(retorno, location.origin);
      return destino.origin === location.origin && destino.pathname === '/soporte/'
        ? destino.href : '';
    } catch (e) { return ''; }
  })();
  const volverASoporte = () => {
    if (!rutaRetorno) return false;
    location.replace(rutaRetorno);
    return true;
  };
  let tokenRecuperacion = hashEntrada.get('restablecer') || '';
  if (tokenRecuperacion) history.replaceState(null, '', location.pathname + location.search);
  const catalogoListo = fetch('../content/registro.json', { cache: 'no-cache' })
    .then(async (r) => {
      if (!r.ok) throw new Error('No se pudieron cargar las opciones de registro. Recarga la página.');
      const datos = await r.json();
      const nombres = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['es'], { type: 'region' }) : null;
      const paises = datos.nacionalidades.split(' ').filter((c) => c !== 'OTRO')
        .map((codigo) => [codigo, nombres ? nombres.of(codigo) : codigo])
        .sort((a, b) => a[1].localeCompare(b[1], 'es'));
      paises.push(['OTRO', 'Otra / no aparece en la lista']);
      const paisesFiscales = paises.filter(([codigo]) => codigo !== 'OTRO');
      for (const [campo, opciones] of [['residencia', paises], ['pais', paisesFiscales],
        ['provincia_es', datos.provincias_es.map((p) => [p, p])],
        ['origen', Object.entries(datos.origenes)]]) {
        document.querySelectorAll(`select[name="${campo}"]`).forEach((select) => {
          opciones.forEach(([valor, etiqueta]) => select.add(new Option(etiqueta, valor)));
        });
      }
      // España: provincia de la lista; resto de países: texto libre (estado o región)
      document.querySelectorAll('select[name="residencia"]').forEach((select) => {
        const form = select.form;
        const alternar = () => {
          const es = select.value === 'ES';
          form.provincia_es.hidden = !es; form.provincia.hidden = es;
          if (es) form.provincia.value = ''; else form.provincia_es.value = '';
        };
        select.addEventListener('change', alternar);
        form.alternarProvincia = alternar;
        alternar();
      });
      return datos;
    }).catch(() => null);
  const provinciaDe = (f) => String(f.get(f.get('residencia') === 'ES' ? 'provincia_es' : 'provincia') || '');

  const exigirCatalogo = async () => {
    if (!await catalogoListo) throw new Error('No se pudieron cargar las opciones de registro. Recarga la página e inténtalo de nuevo.');
  };

  // ---- sesión (localStorage con 24 h de validez; funciona sin él) ----------
  let sesion = null;
  const leerSesion = () => {
    try {
      const s = JSON.parse(localStorage.getItem(CLAVE_SESION) || 'null');
      return s && s.token && s.exp * 1000 > Date.now() ? s : null;
    } catch (e) { return null; }
  };
  const guardarSesion = (s) => {
    sesion = s;
    try { s ? localStorage.setItem(CLAVE_SESION, JSON.stringify(s)) : localStorage.removeItem(CLAVE_SESION); } catch (e) { /* sin almacenamiento */ }
  };

  // ---- API -----------------------------------------------------------------
  const api = async (ruta, cuerpo) => {
    let r;
    try {
      r = await fetch(API + ruta, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo),
        credentials: ruta === '/api/cuenta/discord/iniciar' ? 'include' : 'same-origin',
      });
    } catch (e) {
      throw Object.assign(new Error('No se pudo conectar con el servidor. Inténtalo más tarde.'), { codigo: 'red' });
    }
    const datos = await r.json().catch(() => ({}));
    if (!r.ok || !datos.ok) {
      throw Object.assign(new Error(datos.mensaje || 'No se pudo completar la operación.'), { codigo: datos.codigo || '' });
    }
    return datos;
  };
  // Una respuesta que llega cuando ya se ha cerrado la sesión (o entrado con otra) no se usa.
  const conToken = async (ruta, extra = {}) => {
    const token = sesion && sesion.token;
    const vigente = () => Boolean(sesion && sesion.token === token);
    const obsoleta = () => Object.assign(new Error('La sesión ha cambiado.'), { codigo: 'obsoleta' });
    if (!token) throw obsoleta();
    try {
      const datos = await api(ruta, { token, ...extra });
      if (!vigente()) throw obsoleta();
      return datos;
    } catch (e) {
      throw vigente() ? e : obsoleta();
    }
  };

  // ---- utilidades de UI ----------------------------------------------------
  const mensaje = (form, texto, tipo) => {
    const p = form.querySelector('.cuenta-estado');
    p.textContent = texto || '';
    p.className = 'cuenta-estado' + (tipo ? ' ' + tipo : '');
  };
  const mensajeEn = (id, texto, tipo) => {
    const p = $(id);
    if (!p) return;
    p.textContent = texto || '';
    p.className = 'cuenta-estado' + (tipo ? ' ' + tipo : '');
  };
  const avisoCuenta = (texto, tipo) => mensajeEn('cuenta-aviso', texto, tipo);
  const fecha = (ts) => new Date(ts * 1000).toLocaleDateString('es-ES', { dateStyle: 'long' });
  const textoRestante = (expira) => {
    const segundos = Math.floor(Number(expira) - Date.now() / 1000);
    if (!Number.isFinite(segundos) || segundos <= 0) return 'caducado';
    const d = Math.floor(segundos / 86400);
    const h = Math.floor((segundos % 86400) / 3600);
    const m = Math.floor((segundos % 3600) / 60);
    const s = segundos % 60;
    const partes = [];
    if (d > 0) partes.push(`${d} d`);
    partes.push(`${h} h`, `${m} min`, `${String(s).padStart(2, '0')} s`);
    return `quedan ${partes.join(' ')}`;
  };
  let temporizadorRestante = null;
  const actualizarRestantes = () => {
    document.querySelectorAll('[data-expira]').forEach((nodo) => {
      const expira = Number(nodo.dataset.expira);
      if (Number.isFinite(expira)) nodo.textContent = textoRestante(expira);
    });
  };
  const programarRestantes = () => {
    if (temporizadorRestante) { clearInterval(temporizadorRestante); temporizadorRestante = null; }
    if (!document.querySelector('[data-expira]')) return;
    actualizarRestantes();
    temporizadorRestante = setInterval(actualizarRestantes, 1000);
  };
  const ponerConRestante = (el, texto, expira) => {
    el.replaceChildren(document.createTextNode(texto));
    if (expira) {
      const resto = document.createElement('strong');
      resto.className = 'cuenta-restante';
      resto.dataset.expira = expira;
      el.append(' · ', resto);
    }
  };
  const fragmentoConRestante = (texto, expira) => {
    const frag = document.createDocumentFragment();
    frag.append(document.createTextNode(texto));
    if (expira) {
      const resto = document.createElement('strong');
      resto.className = 'cuenta-restante';
      resto.dataset.expira = expira;
      frag.append(' · ', resto);
    }
    return frag;
  };
  const hace = (ts) => {
    const m = Math.round((Date.now() / 1000 - ts) / 60);
    return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
  };
  const urlStripe = (valor) => {
    const url = new URL(valor);
    if (url.protocol !== 'https:' || !(url.hostname === 'stripe.com' || url.hostname.endsWith('.stripe.com'))) {
      throw new Error('Stripe devolvió una dirección no válida.');
    }
    return url.href;
  };
  // Envuelve un envío de formulario: bloquea el botón y muestra errores.
  const enviar = (form, accion) => form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const boton = form.querySelector('button[type="submit"]');
    if (boton) boton.disabled = true;
    mensaje(form, 'Procesando…');
    try {
      await accion(new FormData(form), form);
    } catch (e) {
      if (e.codigo === 'token') { cerrarSesion(); }
      else if (e.codigo === 'obsoleta') mensaje(form, '');
      else mensaje(form, e.message, 'error');
    } finally {
      if (boton) boton.disabled = false;
    }
  });

  // ---- vistas --------------------------------------------------------------
  const mostrarAcceso = () => {
    $('vista-acceso').hidden = false; $('vista-cuenta').hidden = true;
    $('vista-recuperar').hidden = true; $('vista-restablecer').hidden = true;
  };
  const mostrarRecuperar = () => {
    $('vista-acceso').hidden = true; $('vista-cuenta').hidden = true;
    $('vista-restablecer').hidden = true; $('vista-recuperar').hidden = false;
    $('form-recuperar').elements.email.value = $('form-login').elements.email.value || sesion?.email || '';
  };
  const mostrarRestablecer = () => {
    $('vista-acceso').hidden = true; $('vista-cuenta').hidden = true;
    $('vista-recuperar').hidden = true; $('vista-restablecer').hidden = false;
  };
  // Nada de una cuenta queda en la página para quien entre después en este equipo.
  const limpiarCuenta = () => {
    QPMensajes.limpiar();
    for (const id of ['lista-facturas', 'lista-equipos', 'lic-datos', 'cuenta-email', 'titulo-cuenta', 'cuenta-avatar', 'lic-estado',
      'lic-nota', 'discord-estado', 'plan-resumen', 'tarjeta-info', 'cancelar-info']) {
      if ($(id)) $(id).replaceChildren();
    }
    $('form-perfil').elements.apodo.defaultValue = '';
    $('vista-cuenta').querySelectorAll('form').forEach((f) => f.reset());
    $('vista-cuenta').querySelectorAll('.cuenta-estado').forEach((p) => { p.textContent = ''; });
  };
  const cerrarSesion = () => {
    window.QPAvatares?.cerrar();
    diasOferta = {};
    if (temporizadorRestante) { clearInterval(temporizadorRestante); temporizadorRestante = null; }
    guardarSesion(null);
    limpiarCuenta();
    mostrarAcceso();
  };

  // Precios con el descuento de bienvenida del 50 % ya aplicado: [actual, antes].
  const PRECIOS_PLAN = {
    pro: { mensual: [10, 20], trimestral: [27.5, 55], anual: [100, 200], lifetime: [125, 250] },
    ultra: { mensual: [15, 30], trimestral: [40, 80], anual: [150, 300], lifetime: [187.5, 375] },
    live: { mensual: [10, 20], trimestral: [27.5, 55], anual: [100, 200], lifetime: [125, 250] },
  };
  // El descuento acaba el 31 de enero de 2027 a las 24:00 (península). Manda el servidor, que es quien cobra.
  let bienvenida = Date.now() / 1000 < 1801436400;
  const SUFIJO_PERIODO = { mensual: '/ mes', trimestral: '/ trimestre', anual: '/ año', lifetime: 'pago único' };
  const numeroPrecio = (valor) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(valor);
  // Días de cada periodo con la oferta de lanzamiento. Los da el servidor, y solo si la cuenta aún puede usarla.
  let diasOferta = {};
  const textoRegalo = (dias) => (dias > 0 ? ` · incluye ${dias} días de regalo` : '');
  const textoDias = (periodo) => {
    const d = diasOferta[periodo];
    return d && d.extra > 0 ? ` · ${d.base + d.extra} días (${d.base} + ${d.extra} de regalo)` : '';
  };
  const pintarPreciosPlan = () => {
    const form = $('form-plan');
    if (!form) return;
    const periodo = form.elements.periodo ? form.elements.periodo.value : 'mensual';
    for (const [plan, precios] of Object.entries(PRECIOS_PLAN)) {
      const [rebajado, antes] = precios[periodo] || precios.mensual;
      const actual = bienvenida ? rebajado : antes;
      const nodo = form.querySelector(`[data-plan-precio="${plan}"]`);
      if (nodo) nodo.textContent = `${numeroPrecio(actual)} $`;
      const nodoAntes = form.querySelector(`[data-plan-antes="${plan}"]`);
      if (nodoAntes) {
        nodoAntes.textContent = `${numeroPrecio(antes)} $`;
        nodoAntes.closest('.pricing-discount').hidden = !bienvenida;
      }
      const sufijo = form.querySelector(`[data-plan-sufijo="${plan}"]`);
      if (sufijo) sufijo.textContent = SUFIJO_PERIODO[periodo] || '';
    }
    const elegido = form.elements.plan.value;
    const precio = PRECIOS_PLAN[elegido] && PRECIOS_PLAN[elegido][periodo];
    const nombre = elegido && form.querySelector(`[data-plan="${elegido}"] .plan-nombre`).textContent;
    $('plan-resumen').textContent = precio ? `${nombre} · ${numeroPrecio(precio[bienvenida ? 0 : 1])} $ ${SUFIJO_PERIODO[periodo]}${textoDias(periodo)}` : '';
  };
  // Etiqueta de cada tarjeta: el plan que ya tienes o el que aún no se vende.
  const pintarChips = (planActual) => {
    document.querySelectorAll('#form-plan [data-plan-chip]').forEach((chip) => {
      const plan = chip.dataset.planChip;
      const proximo = document.querySelector(`#form-plan input[name="plan"][value="${plan}"]`).dataset.proximamente === 'true';
      chip.textContent = plan === planActual ? 'Tu plan' : proximo ? 'Próximamente' : '';
      chip.classList.toggle('es-actual', plan === planActual);
    });
  };

  // Selección de plan recibida desde la página de tarifas (?plan=...&periodo=...)
  let seleccionUrlAplicada = false;
  const aplicarSeleccionUrl = () => {
    if (seleccionUrlAplicada) return;
    const form = $('form-plan');
    const plan = paramsEntrada.get('plan');
    const periodo = paramsEntrada.get('periodo');
    if (plan && ['pro', 'ultra', 'live'].includes(plan)) {
      const radio = form.querySelector(`input[name="plan"][value="${plan}"]`);
      if (radio && !radio.disabled) radio.checked = true;
      seleccionUrlAplicada = true;
    }
    if (periodo && ['mensual', 'trimestral', 'anual', 'lifetime'].includes(periodo)) {
      form.elements.periodo.value = periodo;
      seleccionUrlAplicada = true;
    }
  };

  const pintarPlan = (p) => {
    diasOferta = p.oferta || {};
    if (typeof p.bienvenida === 'boolean') bienvenida = p.bienvenida;
    const form = $('form-plan');
    const aviso = $('plan-aviso');
    const fact = p.facturacion || {};
    const pagos = p.pagos || {};
    const lic = p.licencia || {};
    const sub = fact.suscripcion;
    const configurado = Boolean(fact.configurado ?? pagos.configurado);
    const radios = [...form.querySelectorAll('input[name="plan"]')];
    const selectPeriodo = form.elements.periodo;
    const boton = form.querySelector('button[type="submit"]');
    const opcionLifetime = selectPeriodo ? form.querySelector('input[name="periodo"][value="lifetime"]') : null;
    const esProximamente = (r) => r.dataset.proximamente === 'true';
    radios.forEach((r) => { r.disabled = esProximamente(r); });
    if (opcionLifetime) opcionLifetime.disabled = false;

    const subActiva = Boolean(sub && sub.activa);
    const lifetimeActivo = lic.estado === 'activa' && Boolean(lic.lifetime);
    const expirable = lic.estado === 'activa' && !lic.lifetime && Boolean(lic.expira);
    let bloqueo = '';
    let info = '';
    if (lifetimeActivo) {
      bloqueo = 'Tu cuenta ya tiene una licencia de por vida activa. No necesitas comprar otro plan.';
    } else if (!configurado) {
      bloqueo = 'El pago con tarjeta aún no está disponible. Si tienes una clave de licencia, actívala en «Licencia y plan».';
    } else if (subActiva) {
      const planActual = String(sub.plan || lic.plan_codigo || '').trim().toLowerCase();
      radios.forEach((r) => { r.checked = (r.value === planActual); r.disabled = (r.value !== planActual); });
      if (opcionLifetime) opcionLifetime.disabled = true;
      if (selectPeriodo && selectPeriodo.value === 'lifetime') selectPeriodo.value = sub.periodo || 'mensual';
      info = `Tienes una suscripción activa de ${sub.plan_nombre || planActual || 'tu plan'}. Puedes ampliar tiempo con el mismo plan (se sumará a tu vigencia) o cambiar de plan desde «Abrir portal de Stripe» en Facturación.`;
      if (boton) boton.textContent = 'Ampliar tiempo';
    } else if (expirable) {
      const planActual = String(lic.plan_codigo || '').trim().toLowerCase();
      radios.forEach((r) => { if (r.value === planActual) r.disabled = false; });
      if (!seleccionUrlAplicada && planActual && radios.some((r) => r.value === planActual)) {
        radios.forEach((r) => { r.checked = (r.value === planActual); });
      }
      if (opcionLifetime) opcionLifetime.disabled = true;
      if (selectPeriodo && selectPeriodo.value === 'lifetime') selectPeriodo.value = 'mensual';
      info = 'Puedes ampliar tu licencia actual: el tiempo comprado se sumará a su fecha de vigencia.';
      if (boton) boton.textContent = 'Continuar al pago';
    } else {
      if (!radios.some((r) => r.checked && !r.disabled)) {
        const pro = radios.find((r) => r.value === 'pro');
        if (pro) pro.checked = true;
      }
      if (boton) boton.textContent = 'Continuar al pago';
    }
    pintarChips(lic.estado === 'activa' ? String((subActiva && sub.plan) || lic.plan_codigo || '').trim().toLowerCase() : '');
    pintarPreciosPlan();
    const texto = bloqueo || info;
    form.hidden = Boolean(bloqueo);
    aviso.hidden = !texto;
    aviso.textContent = texto;
  };

  const pintarFacturacion = (p) => {
    const fact = p.facturacion || {};
    const pagos = { ...(p.pagos || {}), ...fact };
    const configurado = Boolean(pagos.configurado);
    const lic = p.licencia || {};
    const sub = pagos.suscripcion || null;
    const fiscal = pagos.fiscal || {};

    const filaResumen = (clave, valor) => {
      const dt = document.createElement('dt'); dt.textContent = clave;
      const dd = document.createElement('dd');
      if (valor instanceof Node) dd.appendChild(valor); else dd.textContent = valor;
      $('facturacion-resumen').append(dt, dd);
    };
    $('facturacion-resumen').replaceChildren();
    const plan = lic.estado === 'activa'
      ? [lic.plan, ...(lic.otras || []).map((o) => o.plan)].join(' + ')
      : 'Sin licencia activa';
    filaResumen('Plan', plan);
    const estados = { activa: 'Activa', sin_licencia: 'Sin licencia', caducada: 'Caducada', revocada: 'Revocada' };
    let estado = estados[lic.estado] || lic.estado || 'Sin licencia';
    if (sub && sub.activa && sub.cancel_at_period_end) estado += ' · cancelación programada';
    filaResumen('Estado', estado);
    if (sub && sub.activa) {
      const prox = sub.expira_base || sub.expira;
      if (sub.cancel_at_period_end) {
        filaResumen('Facturación', fragmentoConRestante(
          'No se renovará · acceso hasta el ' + (sub.expira ? fecha(sub.expira) : 'final del periodo'), sub.expira));
      } else if (sub.extension_dias && sub.expira) {
        filaResumen('Facturación', fragmentoConRestante(
          'Renovación automática el ' + (prox ? fecha(prox) : '—') + ' · acceso ampliado hasta el ' + fecha(sub.expira) + textoRegalo(sub.regalo_dias),
          sub.expira));
      } else if (sub.expira) {
        filaResumen('Facturación', fragmentoConRestante(
          'Renovación automática el ' + fecha(prox || sub.expira) + textoRegalo(sub.regalo_dias), sub.expira));
      } else {
        filaResumen('Facturación', 'Suscripción activa');
      }
    } else if (lic.estado === 'activa') {
      if (lic.lifetime) filaResumen('Facturación', 'Pago único (lifetime)');
      else if (lic.expira) filaResumen('Facturación', fragmentoConRestante('Acceso hasta el ' + fecha(lic.expira) + textoRegalo(lic.regalo_dias), lic.expira));
      else filaResumen('Facturación', 'Sin renovación automática');
    } else {
      filaResumen('Facturación', 'Sin suscripción activa');
    }
    if (fiscal.numero) filaResumen('Documento fiscal', `${String(fiscal.tipo || '').toUpperCase()} · ${fiscal.numero}`);
    $('pagos-no-configurado').hidden = configurado;

    const tarjeta = pagos.tarjeta;
    $('tarjeta-info').textContent = tarjeta
      ? `${tarjeta.marca} •••• ${tarjeta.ultimos4}${tarjeta.expira ? ' · caduca ' + tarjeta.expira : ''}`
      : 'Sin tarjeta guardada';
    $('btn-tarjeta').textContent = tarjeta ? 'Cambiar tarjeta' : 'Añadir tarjeta';
    $('btn-tarjeta').disabled = !configurado;
    $('btn-portal').hidden = !pagos.portal;
    $('btn-portal').disabled = !configurado;

    const activa = Boolean(sub && sub.activa);
    const programada = Boolean(activa && sub.cancel_at_period_end);
    const nombrePlan = sub && (sub.plan_nombre || sub.plan) ? ` ${sub.plan_nombre || sub.plan}` : '';
    if (programada) {
      ponerConRestante($('cancelar-info'),
        `Suscripción${nombrePlan} cancelada. Mantienes el acceso hasta el ${sub.expira ? fecha(sub.expira) : 'final del periodo pagado'} y no se harán nuevos cargos.`,
        sub.expira);
      $('btn-cancelar').hidden = true;
      $('btn-reanudar').hidden = false;
      $('btn-reanudar').disabled = !configurado;
    } else if (activa) {
      const prox = sub.expira_base || sub.expira;
      const extra = sub.extension_dias && sub.expira ? ` Acceso ampliado hasta el ${fecha(sub.expira)}.` : '';
      ponerConRestante($('cancelar-info'),
        `Suscripción${nombrePlan} activa${prox ? ' · próxima renovación: ' + fecha(prox) : ''}.${extra} Puedes ampliar tiempo en «Cuenta, plan y acceso» o cancelarla cuando quieras: mantendrás el acceso hasta el final del periodo ya pagado.`,
        sub.expira);
      $('btn-cancelar').hidden = false;
      $('btn-reanudar').hidden = true;
      $('btn-cancelar').disabled = !configurado;
    } else if (lic.estado === 'activa') {
      $('cancelar-info').textContent = lic.lifetime
        ? 'Tu licencia es de pago único (lifetime): no hay ninguna suscripción que cancelar.'
        : 'Tu licencia no tiene cobros recurrentes.';
      $('btn-cancelar').hidden = true;
      $('btn-reanudar').hidden = true;
    } else {
      $('cancelar-info').textContent = 'No tienes ninguna suscripción activa.';
      $('btn-cancelar').hidden = true;
      $('btn-reanudar').hidden = true;
    }

    const ff = $('form-fiscal');
    const poner = (nombre, valor) => { if (ff.elements[nombre]) ff.elements[nombre].value = valor || ''; };
    poner('tipo', fiscal.tipo || 'nif');
    poner('numero', fiscal.numero);
    poner('nombre', fiscal.nombre || (!fiscal.numero ? (p.nombre || p.empresa || '') : ''));
    poner('direccion', fiscal.direccion);
    poner('ciudad', fiscal.ciudad);
    poner('cp', fiscal.cp);
    catalogoListo.then(() => {
      const pais = fiscal.pais || (p.residencia && p.residencia !== 'OTRO' ? p.residencia : '');
      if (ff.elements.pais) ff.elements.pais.value = pais;
    }).catch((e) => console.error(e));
  };

  const CERO_DECIMALES = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);
  const importeFactura = (centimos, moneda) => {
    const m = String(moneda || 'USD').toUpperCase();
    const valor = CERO_DECIMALES.has(m) ? Number(centimos || 0) : Number(centimos || 0) / 100;
    try {
      return new Intl.NumberFormat('es-ES', { style: 'currency', currency: m }).format(valor);
    } catch (e) {
      return `${valor.toFixed(2)} ${m}`;
    }
  };
  const estadosFactura = { paid: 'Pagada', open: 'Pendiente', draft: 'Borrador', void: 'Anulada', uncollectible: 'Impagada' };
  const pintarFacturas = (facturas) => {
    const ul = $('lista-facturas');
    ul.replaceChildren();
    if (!facturas.length) {
      const li = document.createElement('li');
      li.className = 'cuenta-factura-vacia';
      li.textContent = 'Aún no hay facturas de cobros.';
      ul.appendChild(li);
      return;
    }
    facturas.forEach((f) => {
      const li = document.createElement('li');
      li.className = 'cuenta-factura';
      const datos = document.createElement('div');
      datos.className = 'cuenta-factura-datos';
      const titulo = document.createElement('strong');
      titulo.textContent = `Factura ${f.numero || f.id || ''}`.trim();
      datos.appendChild(titulo);
      const detalle = document.createElement('span');
      const partes = [];
      if (f.fecha) partes.push(fecha(f.fecha));
      partes.push(importeFactura(f.importe, f.moneda));
      if (f.descripcion) partes.push(f.descripcion);
      detalle.textContent = partes.join(' · ');
      datos.appendChild(detalle);
      const estado = document.createElement('span');
      estado.className = 'cuenta-badge ' + (f.estado === 'paid' ? 'activa' : 'sin_licencia');
      estado.textContent = estadosFactura[f.estado] || f.estado || 'Emitida';
      datos.appendChild(estado);
      li.appendChild(datos);
      const acciones = document.createElement('div');
      acciones.className = 'button-row';
      const enlace = (href, texto, clase) => {
        const a = document.createElement('a');
        a.className = 'button button-small ' + clase;
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.textContent = texto;
        acciones.appendChild(a);
      };
      if (f.pdf) enlace(f.pdf, 'Descargar factura', 'button-outline');
      if (f.url) enlace(f.url, 'Ver factura', 'button-quiet');
      if (acciones.children.length) li.appendChild(acciones);
      ul.appendChild(li);
    });
  };
  const cargarFacturas = async () => {
    if (!sesion) return;
    mensajeEn('facturas-estado', '');
    try {
      const datos = await conToken('/api/cuenta/facturacion/facturas');
      if (!sesion) return;
      pintarFacturas(datos.facturas || []);
      if (datos.aviso) mensajeEn('facturas-estado', datos.aviso, 'error');
    } catch (e) {
      if (e.codigo === 'token') { cerrarSesion(); return; }
      if (e.codigo === 'obsoleta') return;
      $('lista-facturas').replaceChildren();
      mensajeEn('facturas-estado', e.message, 'error');
    }
  };

  // Con apodo, la cabecera saluda con él; sin él, «Mi cuenta».
  const pintarApodo = (apodo) => {
    const acento = Object.assign(document.createElement('span'), { className: 'text-accent', textContent: apodo || 'cuenta' });
    $('titulo-cuenta').replaceChildren(...(apodo ? [acento] : ['Mi ', acento]));
  };

  const pintarPerfil = (p) => {
    $('correo-sin-confirmar').hidden = p.email_verificado !== false;
    $('cuenta-email').textContent = p.email;
    window.QPAvatares?.pintar(p.avatar, p.email);
    pintarApodo(p.apodo);
    const discord = p.discord || {};
    $('btn-discord-vincular').hidden = Boolean(discord.vinculado);
    $('btn-discord-vincular').disabled = !discord.disponible;
    $('btn-discord-desvincular').hidden = !discord.vinculado;
    $('btn-discord-desvincular').disabled = Boolean(discord.desvinculando);
    const estadosDiscord = {
      pendiente: 'Sincronización pendiente.',
      activa: 'Rol de licencia asignado.',
      sin_licencia: 'Cuenta vinculada. El rol se asignará cuando tengas una licencia activa.',
      no_miembro: 'Únete al servidor de Discord para recibir el rol.',
      desvinculando: 'Retirando el rol y desvinculando la cuenta…',
    };
    $('discord-estado').textContent = discord.vinculado
      ? `${discord.nombre || 'Cuenta de Discord'} · ${estadosDiscord[discord.estado] || 'Sincronización pendiente.'}`
      : discord.disponible ? 'Tu cuenta de Discord todavía no está vinculada.' : 'La vinculación con Discord estará disponible cuando el equipo complete la configuración.';
    const lic = p.licencia;
    const etiquetas = { activa: 'Activa', sin_licencia: 'Sin licencia', caducada: 'Caducada', revocada: 'Revocada' };
    $('lic-estado').textContent = etiquetas[lic.estado] || lic.estado;
    $('lic-estado').className = 'cuenta-badge ' + lic.estado;
    const datos = $('lic-datos');
    datos.replaceChildren();
    const fila = (k, v) => {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd');
      if (v instanceof Node) dd.appendChild(v); else dd.textContent = v;
      datos.append(dt, dd);
      return dd;
    };
    if (lic.clave) fila('Clave', lic.clave);
    if (lic.estado === 'activa') {
      if (lic.productos) fila('Plan', [lic.plan, ...(lic.otras || []).map((o) => o.plan)].join(' + ') + ' · abre ' + lic.productos.join(' y '));
      if (lic.expira) {
        fila('Vigencia', fragmentoConRestante('Hasta el ' + fecha(lic.expira) + textoRegalo(lic.regalo_dias), lic.expira));
      } else {
        fila('Vigencia', 'sin caducidad');
      }
      if (lic.suscripcion && lic.cancel_at_period_end) fila('Renovación', 'cancelada al final del periodo');
      fila('Equipos', String(lic.max_equipos));
    }
    // Con licencia activa también se puede añadir una clave de otro programa (Pro + Live).
    const ampliable = lic.estado === 'activa' && lic.completa === false;
    const necesitaClave = lic.estado !== 'activa' || ampliable;
    $('form-clave').hidden = !necesitaClave;
    $('lic-nota').textContent = lic.estado === 'activa'
      ? 'Ya puedes iniciar sesión en la aplicación con tu correo y contraseña.'
        + (ampliable ? ' Si tienes una clave para otro programa, añádela aquí.' : '')
      : lic.estado === 'sin_licencia'
        ? 'Elige un plan aquí abajo o, si ya tienes una clave de licencia, actívala.'
        : 'Tu licencia ya no es válida. Puedes activar una clave nueva.';
    const f = $('form-perfil');
    $('perfil-pendiente').hidden = Boolean(p.residencia);
    try {
      f.apodo.value = f.apodo.defaultValue = p.apodo || ''; f.nombre.value = p.nombre || ''; f.empresa.value = p.empresa || ''; f.ciudad.value = p.ciudad || '';
      catalogoListo.then(() => {
        f.residencia.value = p.residencia || '';
        if (f.alternarProvincia) f.alternarProvincia();
        (p.residencia === 'ES' ? f.provincia_es : f.provincia).value = p.provincia || '';
        f.origen.value = p.origen || '';
      }).catch((e) => console.error(e));
    } catch (e) { console.error('Perfil sin dibujar:', e); }
    const ul = $('lista-equipos');
    ul.replaceChildren();
    if (!p.equipos.length) {
      const li = document.createElement('li'); li.textContent = 'Aún no has usado la aplicación en ningún equipo.'; ul.appendChild(li);
    }
    p.equipos.forEach((e) => {
      const li = document.createElement('li');
      const n = document.createElement('span'); n.textContent = e.nombre || 'Equipo';
      const u = document.createElement('span'); u.textContent = e.conectado ? 'conectado' : hace(e.ultimo); if (e.conectado) u.className = 'on';
      li.append(n, u); ul.appendChild(li);
    });
    pintarPlan(p);
    pintarFacturacion(p);
    programarRestantes();
  };

  const cargarCuenta = async () => {
    let perfil;
    try {
      perfil = await conToken('/api/cuenta/perfil');
    } catch (e) {
      if (e.codigo === 'obsoleta') return;
      cerrarSesion();
      if (e.codigo === 'red') mensaje($('form-login'), e.message, 'error');
      return;
    }
    // un fallo al dibujar la ficha NO debe parecer un login fallido (antes volvía al acceso en silencio)
    try { pintarPerfil(perfil); } catch (e) { console.error('No se pudo dibujar la cuenta:', e); }
    $('vista-acceso').hidden = true; $('vista-cuenta').hidden = false;
    QPMensajes.numero(perfil.soporte_sin_leer);
    if (!$('seccion-mensajes').hidden) QPMensajes.abrir();
    cargarFacturas();
  };
  // Al volver a la página se ponen al día el apodo y la foto, por si se han cambiado en el programa.
  let apodoVisto = 0;
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !sesion || $('vista-cuenta').hidden || $('dialogo-avatar').open || Date.now() - apodoVisto < 5000) return;
    apodoVisto = Date.now();
    try {
      const p = await conToken('/api/cuenta/perfil'), campo = $('form-perfil').elements.apodo;
      if ($('dialogo-avatar').open) return;
      window.QPAvatares?.pintar(p.avatar, p.email);
      pintarApodo(p.apodo);
      if (campo.value === campo.defaultValue) campo.value = campo.defaultValue = p.apodo || '';   // sin pisar lo que se esté escribiendo
    } catch (e) { /* se verá al recargar */ }
  });
  const iniciar = (datos) => {
    guardarSesion({ token: datos.token, exp: datos.exp });
    if (volverASoporte()) return Promise.resolve();
    return cargarCuenta().then(() => procesarRetornos());
  };

  const limpiarUrlRetorno = () => {
    const url = new URL(location.href);
    let cambio = false;
    for (const clave of ['checkout', 'tarjeta', 'session_id']) {
      if (url.searchParams.has(clave)) { url.searchParams.delete(clave); cambio = true; }
    }
    if (cambio) history.replaceState(null, '', url.pathname + url.search + url.hash);
  };
  const procesarRetornos = async () => {
    if (!retornoCheckout && !retornoTarjeta) return;
    limpiarUrlRetorno();
    if (!sesion) return;
    if (retornoCheckout === 'success') {
      avisoCuenta('Pago completado. La licencia se activa automáticamente cuando Stripe confirma el cobro; si aún no aparece, se actualizará en unos segundos.');
      setTimeout(() => { if (sesion) cargarCuenta(); }, 2500);
    } else if (retornoCheckout === 'cancel') {
      avisoCuenta('Pago cancelado. No se ha realizado ningún cargo.');
    }
    if (retornoTarjeta === 'ok' && sessionTarjeta) {
      mensajeEn('tarjeta-estado', 'Guardando tarjeta…');
      try {
        await conToken('/api/cuenta/facturacion/tarjeta/confirmar', { session_id: sessionTarjeta });
        await cargarCuenta();
        mensajeEn('tarjeta-estado', 'Tarjeta guardada. Se usará en las próximas renovaciones.', 'ok');
      } catch (e) {
        if (e.codigo === 'token') { cerrarSesion(); return; }
        mensajeEn('tarjeta-estado', e.message, 'error');
      }
    } else if (retornoTarjeta === 'cancel') {
      mensajeEn('tarjeta-estado', 'No se ha guardado ninguna tarjeta.');
    }
  };

  window.QPAvatares?.alGuardar(async (avatar) => {
    try {
      await conToken('/api/cuenta/avatar', { avatar });
    } catch (e) {
      if (e.codigo === 'token') cerrarSesion();
      throw e;
    }
  });

  // ---- pestañas ------------------------------------------------------------
  const pestana = (cual) => {
    const login = cual === 'login';
    $('tab-login').setAttribute('aria-selected', login); $('tab-alta').setAttribute('aria-selected', !login);
    $('form-login').hidden = !login; $('form-alta').hidden = login;
  };
  $('tab-login').addEventListener('click', () => pestana('login'));
  $('tab-alta').addEventListener('click', () => pestana('alta'));
  if (location.hash === '#crear' || paramsEntrada.get('plan')) pestana('alta');

  // ---- formularios ---------------------------------------------------------
  enviar($('form-login'), async (f, form) => {
    const email = String(f.get('email')).trim(), password = String(f.get('password'));
    if (!email || !password) throw new Error('Introduce tu correo y tu contraseña.');
    const datos = await api('/api/cuenta/login', { email, password });
    form.reset(); mensaje(form, '');
    await iniciar(datos);
  });

  // Control contra bots: el servidor pone un reto y el navegador lo resuelve (1-2 s) mientras se rellena el formulario.
  const resolverReto = async () => {
    let datos;
    try { datos = await api('/api/registro/reto', {}); } catch (e) {
      if (e.codigo === 'red') throw e;
      return {};                                    // servidor sin este control
    }
    const texto = new TextEncoder(), LOTE = 256;
    for (let inicio = 0; ; inicio += LOTE) {
      const lote = await Promise.all(Array.from({ length: LOTE }, (_, i) => crypto.subtle.digest('SHA-256', texto.encode(datos.reto + ':' + (inicio + i)))));
      const i = lote.findIndex((h) => new DataView(h).getUint32(0) >>> (32 - datos.bits) === 0);
      if (i >= 0) return { reto: datos.reto, solucion: inicio + i };
    }
  };
  let retoListo = null;
  const prepararReto = () => {
    if (!retoListo || Date.now() - retoListo.desde > 600000) {
      retoListo = { desde: Date.now(), valor: resolverReto() };
      retoListo.valor.catch(() => { retoListo = null; });
    }
    return retoListo.valor;
  };
  $('form-alta').addEventListener('focusin', prepararReto);
  const registrar = async (cuerpo, repetir = true) => {
    const solucion = await prepararReto();
    retoListo = null;                               // cada reto vale una vez
    try {
      return await api('/api/registro', { ...cuerpo, ...solucion });
    } catch (e) {
      if (e.codigo !== 'reto' || !repetir) throw e; // caducado o servidor reiniciado: se resuelve otro
      return registrar(cuerpo, false);
    }
  };

  enviar($('form-alta'), async (f, form) => {
    await exigirCatalogo();
    const email = String(f.get('email')).trim(), password = String(f.get('password'));
    if (!email) throw new Error('Introduce tu correo.');
    if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
    if (password !== String(f.get('password2'))) throw new Error('Las contraseñas no coinciden.');
    const residencia = String(f.get('residencia') || '');
    if (!residencia) throw new Error('Selecciona tu país de residencia.');
    if (!f.get('acepta_legal')) throw new Error('Para crear la cuenta debes aceptar los Términos y condiciones y la Política de privacidad.');
    const datos = await registrar({ email, password, residencia,
      provincia: provinciaDe(f), ciudad: String(f.get('ciudad') || ''),
      nombre: String(f.get('nombre') || ''), origen: String(f.get('origen') || ''),
      acepta_legal: true, version_legal: VERSION_LEGAL });
    form.reset();
    if (form.alternarProvincia) form.alternarProvincia();
    if (datos.pendiente) {            // servidor apagado: el buzón guardó el correo, sin cuenta todavía
      mensaje(form, datos.mensaje || 'El servidor no está disponible. Inténtalo de nuevo más tarde.', 'error');
      return;
    }
    mensaje(form, '');
    await iniciar(datos);
  });

  // ---- clave de licencia: los guiones se añaden solos al teclear o pegar ----------
  const PREFIJO = 'QPB';
  const formatearClave = (texto) => {
    const limpio = String(texto).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!limpio) return '';
    if (PREFIJO.startsWith(limpio)) return limpio;            // «Q», «QP», «QPB» a medio escribir
    const cuerpo = (limpio.startsWith(PREFIJO) ? limpio.slice(PREFIJO.length) : limpio).slice(0, 16);
    const grupos = cuerpo.match(/.{1,4}/g) || [];
    return PREFIJO + (grupos.length ? '-' + grupos.join('-') : '');
  };
  const campoClave = $('form-clave').elements.clave;
  campoClave.addEventListener('input', () => {
    const antes = campoClave.value;
    const caretAlFinal = campoClave.selectionStart === antes.length;
    // letras/dígitos a la izquierda del cursor (para recolocarlo tras reformatear)
    const previos = antes.slice(0, campoClave.selectionStart).toUpperCase().replace(/[^A-Z0-9]/g, '').length;
    const despues = formatearClave(antes);
    if (despues === antes) return;
    campoClave.value = despues;
    let pos = despues.length;
    if (!caretAlFinal) {
      const anadidoPrefijo = !antes.toUpperCase().replace(/[^A-Z0-9]/g, '').startsWith(PREFIJO)
        && despues.startsWith(PREFIJO) ? PREFIJO.length : 0;
      let vistos = 0;
      pos = 0;
      while (pos < despues.length && vistos < previos + anadidoPrefijo) {
        if (/[A-Z0-9]/.test(despues[pos])) vistos++;
        pos++;
      }
    }
    try { campoClave.setSelectionRange(pos, pos); } catch (e) { /* tipos de campo sin selección */ }
  });

  enviar($('form-clave'), async (f, form) => {
    const clave = String(f.get('clave')).trim().toUpperCase();
    if (!clave) throw new Error('Introduce tu clave de licencia.');
    await conToken('/api/cuenta/activar', { clave });
    form.reset();
    await cargarCuenta();
    mensaje(form, 'Licencia activada.', 'ok');
  });

  aplicarSeleccionUrl();
  pintarPreciosPlan();
  $('form-plan').addEventListener('change', pintarPreciosPlan);
  enviar($('form-plan'), async (f) => {
    const plan = String(f.get('plan') || '');
    const periodo = String(f.get('periodo') || '');
    if (!plan) throw new Error('Selecciona un plan.');
    const datos = await conToken('/api/cuenta/checkout', { plan, periodo });
    location.assign(urlStripe(datos.url));
  });

  enviar($('form-fiscal'), async (f, form) => {
    const numero = String(f.get('numero') || '').trim();
    if (!numero) throw new Error('Introduce el número de NIF, DNI u otro documento fiscal.');
    const datos = await conToken('/api/cuenta/facturacion/datos-fiscales', {
      tipo: String(f.get('tipo') || ''),
      numero,
      nombre: String(f.get('nombre') || ''),
      direccion: String(f.get('direccion') || ''),
      ciudad: String(f.get('ciudad') || ''),
      cp: String(f.get('cp') || ''),
      pais: String(f.get('pais') || ''),
    });
    await cargarCuenta();
    mensaje(form, datos.aviso || 'Datos fiscales guardados. Se aplicarán a las próximas facturas.', 'ok');
  });

  enviar($('form-perfil'), async (f, form) => {
    await exigirCatalogo();
    const residencia = String(f.get('residencia') || '');
    if (!residencia) throw new Error('Selecciona tu país de residencia.');
    const apodo = String(f.get('apodo') || '').replace(/\s+/g, ' ').trim();
    await conToken('/api/cuenta/guardar', {
      apodo,
      nombre: String(f.get('nombre')), empresa: String(f.get('empresa')),
      residencia, provincia: provinciaDe(f), ciudad: String(f.get('ciudad') || ''), origen: String(f.get('origen') || ''),
    });
    $('perfil-pendiente').hidden = true;
    form.elements.apodo.value = form.elements.apodo.defaultValue = apodo;
    pintarApodo(apodo);
    mensaje(form, 'Perfil guardado.', 'ok');
  });

  enviar($('form-password'), async (f, form) => {
    const nueva = String(f.get('nueva'));
    if (nueva.length < 8) throw new Error('La contraseña nueva debe tener al menos 8 caracteres.');
    await conToken('/api/cuenta/password', { actual: String(f.get('actual')), nueva });
    form.reset();
    cerrarSesion(); pestana('login');
    mensaje($('form-login'), 'Contraseña cambiada. Inicia sesión con la nueva contraseña.', 'ok');
  });

  enviar($('form-recuperar'), async (f, form) => {
    const email = String(f.get('email') || '').trim();
    if (!email || !$('form-recuperar').elements.email.checkValidity()) throw new Error('Introduce un correo electrónico válido.');
    const datos = await api('/api/password/solicitar', { email });
    mensaje(form, datos.mensaje, 'ok');
  });
  enviar($('form-restablecer'), async (f, form) => {
    const password = String(f.get('password') || ''), password2 = String(f.get('password2') || '');
    if (password.length < 8 || password.length > 200) throw new Error('La contraseña debe tener entre 8 y 200 caracteres.');
    if (password !== password2) throw new Error('Las contraseñas no coinciden.');
    if (!tokenRecuperacion) throw new Error('Solicita un nuevo enlace de recuperación.');
    const datos = await api('/api/password/restablecer', { token: tokenRecuperacion, password, password2 });
    tokenRecuperacion = '';
    form.reset(); cerrarSesion(); pestana('login');
    mensaje($('form-login'), datos.mensaje, 'ok');
  });
  $('btn-recuperar').addEventListener('click', mostrarRecuperar);
  $('btn-recuperar-volver').addEventListener('click', () => { mostrarAcceso(); pestana('login'); });
  $('btn-restablecer-otro').addEventListener('click', mostrarRecuperar);

  $('btn-salir').addEventListener('click', cerrarSesion);

  // ---- pestañas de Mi cuenta ------------------------------------------------
  const pestanasCuenta = {
    cuenta: ['tab-cuenta', 'seccion-acceso'],
    facturacion: ['tab-facturacion', 'seccion-facturacion'],
    ajustes: ['tab-ajustes', 'seccion-ajustes'],
    mensajes: ['tab-mensajes', 'seccion-mensajes'],
  };
  const pestanaCuenta = (cual) => {
    const elegida = Object.prototype.hasOwnProperty.call(pestanasCuenta, cual) ? cual : 'cuenta';
    for (const [clave, [idTab, idPanel]] of Object.entries(pestanasCuenta)) {
      const activa = clave === elegida;
      const tab = $(idTab), panel = $(idPanel);
      if (tab) tab.setAttribute('aria-selected', String(activa));
      if (panel) panel.hidden = !activa;
    }
    if (elegida === 'mensajes' && sesion) QPMensajes.abrir(); else QPMensajes.cerrar();
  };
  for (const [clave, [idTab]] of Object.entries(pestanasCuenta)) {
    const tab = $(idTab);
    if (tab) tab.addEventListener('click', () => pestanaCuenta(clave));
  }
  QPMensajes.iniciar({ pedir: conToken, salir: cerrarSesion });
  pestanaCuenta(location.hash.slice(1));
  addEventListener('hashchange', () => { if (location.hash === '#mensajes') pestanaCuenta('mensajes'); });

  // ---- facturación: tarjeta, cancelación y portal de Stripe ---------------
  $('btn-tarjeta').addEventListener('click', async () => {
    const boton = $('btn-tarjeta');
    boton.disabled = true;
    mensajeEn('tarjeta-estado', 'Abriendo Stripe para añadir la tarjeta…');
    try {
      const datos = await conToken('/api/cuenta/facturacion/tarjeta');
      location.assign(urlStripe(datos.url));
    } catch (e) {
      if (e.codigo === 'token') { cerrarSesion(); return; }
      mensajeEn('tarjeta-estado', e.message, 'error');
      boton.disabled = false;
    }
  });
  $('btn-portal').addEventListener('click', async () => {
    const boton = $('btn-portal');
    boton.disabled = true;
    mensajeEn('tarjeta-estado', 'Abriendo el portal de Stripe…');
    try {
      const datos = await conToken('/api/cuenta/facturacion/portal');
      location.assign(urlStripe(datos.url));
    } catch (e) {
      if (e.codigo === 'token') { cerrarSesion(); return; }
      mensajeEn('tarjeta-estado', e.message, 'error');
      boton.disabled = false;
    }
  });
  $('btn-cancelar').addEventListener('click', async () => {
    if (!confirm('¿Cancelar la suscripción? Mantendrás el acceso hasta el final del periodo ya pagado y no se harán nuevos cargos.')) return;
    const boton = $('btn-cancelar');
    boton.disabled = true;
    mensajeEn('cancelar-estado', 'Cancelando la suscripción…');
    try {
      await conToken('/api/cuenta/facturacion/cancelar', { inmediato: false });
      await cargarCuenta();
      mensajeEn('cancelar-estado', 'Suscripción cancelada. Mantienes el acceso hasta el final del periodo pagado.', 'ok');
    } catch (e) {
      if (e.codigo === 'token') { cerrarSesion(); return; }
      mensajeEn('cancelar-estado', e.message, 'error');
      boton.disabled = false;
    }
  });
  $('btn-reanudar').addEventListener('click', async () => {
    const boton = $('btn-reanudar');
    boton.disabled = true;
    mensajeEn('cancelar-estado', 'Reanudando la suscripción…');
    try {
      await conToken('/api/cuenta/facturacion/reanudar');
      await cargarCuenta();
      mensajeEn('cancelar-estado', 'Suscripción reanudada. Se renovará de nuevo al final del periodo.', 'ok');
    } catch (e) {
      if (e.codigo === 'token') { cerrarSesion(); return; }
      mensajeEn('cancelar-estado', e.message, 'error');
      boton.disabled = false;
    }
  });

  $('btn-discord-vincular').addEventListener('click', async () => {
    const boton = $('btn-discord-vincular');
    boton.disabled = true;
    $('discord-estado').textContent = 'Abriendo la autorización de Discord…';
    try {
      const datos = await conToken('/api/cuenta/discord/iniciar');
      const url = new URL(datos.url);
      if (url.origin !== 'https://discord.com' || url.pathname !== '/oauth2/authorize') throw new Error('Discord devolvió una autorización no válida.');
      location.assign(url.href);
    } catch (e) {
      $('discord-estado').textContent = e.message;
      if (e.codigo === 'token') cerrarSesion();
      boton.disabled = false;
    }
  });
  $('btn-discord-desvincular').addEventListener('click', async () => {
    $('btn-discord-desvincular').disabled = true;
    try {
      await conToken('/api/cuenta/discord/desvincular');
      await cargarCuenta();
    } catch (e) {
      $('discord-estado').textContent = e.message;
      if (e.codigo === 'token') cerrarSesion();
      $('btn-discord-desvincular').disabled = false;
    }
  });
  $('btn-confirmar-correo').addEventListener('click', async () => {
    const boton = $('btn-confirmar-correo');
    boton.disabled = true;
    try {
      mensajeEn('confirmar-correo-estado', (await conToken('/api/cuenta/correo/reenviar')).mensaje);
    } catch (e) {
      if (e.codigo === 'token') cerrarSesion(); else if (e.codigo !== 'obsoleta') mensajeEn('confirmar-correo-estado', e.message, 'error');
    } finally { boton.disabled = false; }
  });
  $('btn-discord-refrescar').addEventListener('click', cargarCuenta);

  const retornoDiscord = hashEntrada.get('discord');
  if (retornoDiscord) {
    history.replaceState(null, '', location.pathname + location.search);
  }

  sesion = leerSesion();
  if (tokenRecuperacion) mostrarRestablecer();
  else if (location.hash === '#recuperar') mostrarRecuperar();
  else if (sesion) {
    if (volverASoporte()) return;
    cargarCuenta().then(() => {
      if (retornoDiscord === 'error') $('discord-estado').textContent = 'No se completó la vinculación de Discord. Vuelve a intentarlo.';
      return procesarRetornos();
    });
  } else mostrarAcceso();
})();
