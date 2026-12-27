(() => {
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  const API = local ? 'http://127.0.0.1:8787' : 'https://api.quantpowerbuilder.com';
  const CLAVE_SESION = 'qp_cuenta';
  // Fecha de los textos legales aceptados en el alta (privacidad/términos).
  const VERSION_LEGAL = '2026-12-27';
  const $ = (id) => document.getElementById(id);
  const PLANES = {
    pro: { nombre: 'Pro', producto: 'Quant Power Builder', precios: { mensual: 20, trimestral: 55, anual: 200, lifetime: 250 } },
    ultra: { nombre: 'Ultra', producto: 'Quant Power Builder + Quant Power Manager', precios: { mensual: 30, trimestral: 80, anual: 300, lifetime: 375 } },
    live: { nombre: 'Live', producto: 'Quant Power Manager', precios: { mensual: 20, trimestral: 55, anual: 200, lifetime: 250 } },
  };
  const PERIODOS = { mensual: 'Mensual', trimestral: 'Trimestral', anual: 'Anual', lifetime: 'Lifetime (pago único)' };
  const consulta = new URLSearchParams(location.search);
  const planPedido = consulta.get('plan');
  const periodoPedido = consulta.get('periodo');
  const checkoutEstado = consulta.get('checkout');
  let reintentosCheckout = 0;
  const hashEntrada = new URLSearchParams(location.hash.slice(1));
  const rutaRetorno = (() => {
    const retorno = new URLSearchParams(location.search).get('return');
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
      for (const [campo, opciones] of [['residencia', paises], ['provincia_es', datos.provincias_es.map((p) => [p, p])],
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
  const conToken = (ruta, extra = {}) => api(ruta, { token: sesion.token, ...extra });

  // ---- utilidades de UI ----------------------------------------------------
  const mensaje = (form, texto, tipo) => {
    const p = form.querySelector('.cuenta-estado');
    p.textContent = texto || '';
    p.className = 'cuenta-estado' + (tipo ? ' ' + tipo : '');
  };
  const fecha = (ts) => new Date(ts * 1000).toLocaleDateString('es-ES', { dateStyle: 'long' });
  const hace = (ts) => {
    const m = Math.round((Date.now() / 1000 - ts) / 60);
    return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${Math.round(m / 1440)} d`;
  };
  // Envuelve un envío de formulario: bloquea el botón y muestra errores.
  const enviar = (form, accion) => form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const boton = form.querySelector('button[type="submit"]');
    boton.disabled = true;
    mensaje(form, 'Procesando…');
    try {
      await accion(new FormData(form), form);
    } catch (e) {
      if (e.codigo === 'token') { cerrarSesion(); }
      else mensaje(form, e.message, 'error');
    } finally {
      boton.disabled = false;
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
  const cerrarSesion = () => { guardarSesion(null); mostrarAcceso(); };

  function actualizarResumenCheckout() {
    const form = $('form-checkout');
    if (!form) return;
    const plan = PLANES[form.plan.value] || PLANES.pro;
    const periodo = form.periodo.value;
    const precio = plan.precios[periodo];
    const sufijo = periodo === 'lifetime' ? 'pago único'
      : periodo === 'mensual' ? 'al mes' : periodo === 'trimestral' ? 'por trimestre' : 'al año';
    const resumen = $('checkout-resumen');
    if (resumen) resumen.textContent = `${plan.nombre} · ${plan.producto} · ${PERIODOS[periodo] || periodo} · ${precio} $ ${sufijo}`;
    const boton = $('btn-checkout');
    if (boton) boton.textContent = periodo === 'lifetime' ? 'Comprar lifetime' : 'Suscribirse';
  }

  const pintarPerfil = (p) => {
    $('cuenta-email').textContent = p.email;
    const discord = p.discord || {};
    $('btn-discord-vincular').hidden = Boolean(discord.vinculado);
    $('btn-discord-vincular').disabled = !discord.disponible;
    $('btn-discord-desvincular').hidden = !discord.vinculado;
    $('btn-discord-desvincular').disabled = Boolean(discord.desvinculando);
    const estadosDiscord = {
      pendiente: 'Sincronización pendiente.',
      activa: 'Rol «Licencia activa» asignado.',
      sin_licencia: 'Cuenta vinculada. El rol se asignará cuando tengas una licencia activa.',
      no_miembro: 'Únete al servidor de Discord para recibir el rol.',
      desvinculando: 'Retirando el rol y desvinculando la cuenta…',
    };
    $('discord-estado').textContent = discord.vinculado
      ? `${discord.nombre || 'Cuenta de Discord'} · ${estadosDiscord[discord.estado] || 'Sincronización pendiente.'}`
      : discord.disponible ? 'Tu cuenta de Discord todavía no está vinculada.' : 'La vinculación con Discord estará disponible cuando el equipo complete la configuración.';
    const lic = p.licencia || {};
    const etiquetas = { activa: 'Activa', sin_licencia: 'Sin licencia', caducada: 'Caducada', revocada: 'Revocada' };
    $('lic-estado').textContent = etiquetas[lic.estado] || lic.estado || 'Sin licencia';
    $('lic-estado').className = 'cuenta-badge ' + (lic.estado || 'sin_licencia');
    const datos = $('lic-datos');
    datos.replaceChildren();
    const filaEn = (dl, k, v) => {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      dl.append(dt, dd);
    };
    if (lic.plan) filaEn(datos, 'Plan', lic.plan + (lic.productos && lic.productos.length ? ' · ' + lic.productos.join(' + ') : ''));
    if (lic.estado === 'activa') {
      if (lic.suscripcion) {
        filaEn(datos, 'Suscripción', lic.cancel_at_period_end ? 'Cancelación programada' : 'Activa');
        filaEn(datos, 'Vigente hasta', lic.expira ? fecha(lic.expira) : '—');
      } else if (lic.lifetime || !lic.expira) {
        filaEn(datos, 'Licencia', 'Lifetime · sin caducidad');
      } else {
        filaEn(datos, 'Vigencia', 'hasta el ' + fecha(lic.expira));
      }
      filaEn(datos, 'Equipos', String(lic.max_equipos || 2));
    } else if (lic.expira) {
      filaEn(datos, 'Vigencia', 'hasta el ' + fecha(lic.expira));
    }
    $('lic-nota').textContent = lic.estado === 'activa'
      ? 'Ya puedes iniciar sesión en la aplicación con tu correo y contraseña.'
      : lic.estado === 'sin_licencia'
        ? 'Tu cuenta no tiene una licencia activa. Elige un plan abajo para poder entrar en la aplicación.'
        : lic.estado === 'caducada'
          ? 'Tu suscripción o licencia ha caducado. Renueva abajo o desde Facturación para volver a entrar.'
          : 'Tu licencia no está activa. Elige un plan o escribe a info@quantpowerbuilder.com.';

    const pagos = p.pagos || {};
    const facDatos = $('fac-datos');
    facDatos.replaceChildren();
    const tarjeta = pagos.tarjeta
      ? `${pagos.tarjeta.marca} ···· ${pagos.tarjeta.ultimos4}${pagos.tarjeta.expira ? ' · ' + pagos.tarjeta.expira : ''}`
      : '';
    const esSuscripcion = Boolean(lic.suscripcion || lic.origen === 'stripe_suscripcion');
    const esLifetime = Boolean(lic.lifetime || lic.origen === 'lifetime' || lic.origen === 'stripe_lifetime');
    const activa = lic.estado === 'activa';
    if (esSuscripcion) {
      filaEn(facDatos, 'Plan', (lic.plan || '—') + (lic.periodo ? ' · ' + (PERIODOS[lic.periodo] || lic.periodo) : ''));
      filaEn(facDatos, 'Estado', !activa ? (etiquetas[lic.estado] || lic.estado)
        : lic.cancel_at_period_end ? 'Cancelación programada' : 'Activa');
      if (lic.expira) filaEn(facDatos, lic.cancel_at_period_end ? 'Acceso hasta' : 'Próxima renovación', fecha(lic.expira));
      if (tarjeta) filaEn(facDatos, 'Tarjeta', tarjeta);
      $('fac-estado').textContent = !activa ? (etiquetas[lic.estado] || lic.estado)
        : lic.cancel_at_period_end ? 'Cancelación programada' : 'Activa';
      $('fac-estado').className = 'cuenta-badge ' + (activa ? 'activa' : (lic.estado || 'sin_licencia'));
      $('fac-nota').textContent = 'Desde el portal seguro de Stripe puedes cambiar de plan, actualizar la tarjeta, descargar facturas o cancelar la suscripción. Si cancelas, mantienes el acceso hasta el final del periodo.';
    } else if (esLifetime && activa) {
      filaEn(facDatos, 'Plan', lic.plan || '—');
      filaEn(facDatos, 'Modalidad', 'Licencia lifetime');
      filaEn(facDatos, 'Renovación', 'No requiere suscripción ni tarjeta');
      $('fac-estado').textContent = 'Lifetime';
      $('fac-estado').className = 'cuenta-badge activa';
      $('fac-nota').textContent = 'Tu licencia lifetime no caduca y no necesita renovación. Para facturas o datos de pago, usa el portal si está disponible.';
    } else {
      filaEn(facDatos, 'Suscripción', 'Sin suscripción activa');
      $('fac-estado').textContent = 'Sin suscripción';
      $('fac-estado').className = 'cuenta-badge sin_licencia';
      $('fac-nota').textContent = 'Elige un plan abajo para contratar. El pago se realiza en Stripe y la licencia se activa automáticamente.';
    }
    $('btn-portal').hidden = !pagos.portal;
    $('btn-portal').disabled = false;

    const suscripcionActiva = esSuscripcion && activa;
    const lifetimeCompleto = esLifetime && activa && lic.completa;
    $('card-contratar').hidden = suscripcionActiva || lifetimeCompleto;
    if (!suscripcionActiva && !lifetimeCompleto) {
      const fCheckout = $('form-checkout');
      const plan = PLANES[planPedido] ? planPedido : (PLANES[fCheckout.plan.value] ? fCheckout.plan.value : 'pro');
      const periodo = PERIODOS[periodoPedido] ? periodoPedido : (PERIODOS[fCheckout.periodo.value] ? fCheckout.periodo.value : 'mensual');
      fCheckout.plan.value = plan;
      fCheckout.periodo.value = periodo;
      actualizarResumenCheckout();
    }
    if (checkoutEstado === 'success') {
      $('fac-mensaje').textContent = activa
        ? 'Pago completado. Tu licencia ya está activa.'
        : 'Pago completado. Estamos activando tu licencia; actualiza en unos segundos.';
      $('fac-mensaje').className = 'cuenta-estado ok';
      if (!activa && reintentosCheckout < 3) {
        reintentosCheckout += 1;
        setTimeout(() => { cargarCuenta(); }, 2500);
      }
    } else if (checkoutEstado === 'cancel') {
      $('fac-mensaje').textContent = 'Pago cancelado. No se ha realizado ningún cargo.';
      $('fac-mensaje').className = 'cuenta-estado';
    }
    const f = $('form-perfil');
    $('perfil-pendiente').hidden = Boolean(p.residencia);
    try {
      f.nombre.value = p.nombre; f.empresa.value = p.empresa; f.ciudad.value = p.ciudad || '';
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
  };

  const cargarCuenta = async () => {
    let perfil;
    try {
      perfil = await conToken('/api/cuenta/perfil');
    } catch (e) {
      cerrarSesion();
      if (e.codigo === 'red') mensaje($('form-login'), e.message, 'error');
      return;
    }
    // un fallo al dibujar la ficha NO debe parecer un login fallido (antes volvía al acceso en silencio)
    try { pintarPerfil(perfil); } catch (e) { console.error('No se pudo dibujar la cuenta:', e); }
    $('vista-acceso').hidden = true; $('vista-cuenta').hidden = false;
  };
  const iniciar = (datos) => {
    guardarSesion({ token: datos.token, exp: datos.exp });
    if (volverASoporte()) return Promise.resolve();
    return cargarCuenta();
  };

  // ---- pestañas ------------------------------------------------------------
  const pestana = (cual) => {
    const login = cual === 'login';
    $('tab-login').setAttribute('aria-selected', login); $('tab-alta').setAttribute('aria-selected', !login);
    $('form-login').hidden = !login; $('form-alta').hidden = login;
  };
  $('tab-login').addEventListener('click', () => pestana('login'));
  $('tab-alta').addEventListener('click', () => pestana('alta'));
  if (location.hash === '#crear' || planPedido) pestana('alta');

  // ---- formularios ---------------------------------------------------------
  enviar($('form-login'), async (f, form) => {
    const email = String(f.get('email')).trim(), password = String(f.get('password'));
    if (!email || !password) throw new Error('Introduce tu correo y tu contraseña.');
    const datos = await api('/api/cuenta/login', { email, password });
    form.reset(); mensaje(form, '');
    await iniciar(datos);
  });

  enviar($('form-alta'), async (f, form) => {
    await exigirCatalogo();
    const email = String(f.get('email')).trim(), password = String(f.get('password'));
    if (!email) throw new Error('Introduce tu correo.');
    if (password.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres.');
    if (password !== String(f.get('password2'))) throw new Error('Las contraseñas no coinciden.');
    const residencia = String(f.get('residencia') || '');
    if (!residencia) throw new Error('Selecciona tu país de residencia.');
    if (!f.get('acepta_legal')) throw new Error('Para crear la cuenta debes aceptar los Términos y condiciones y la Política de privacidad.');
    const datos = await api('/api/registro', { email, password, residencia,
      provincia: provinciaDe(f), ciudad: String(f.get('ciudad') || ''),
      nombre: String(f.get('nombre') || ''), origen: String(f.get('origen') || ''),
      acepta_legal: true, version_legal: VERSION_LEGAL });
    form.reset();
    if (form.alternarProvincia) form.alternarProvincia();
    if (datos.pendiente) {            // servidor sin disponible: no se creó la cuenta
      mensaje(form, datos.mensaje || 'No se pudo crear la cuenta. Inténtalo de nuevo más tarde.', 'error');
      return;
    }
    mensaje(form, '');
    await iniciar(datos);
  });

  $('form-checkout').plan.addEventListener('change', actualizarResumenCheckout);
  $('form-checkout').periodo.addEventListener('change', actualizarResumenCheckout);
  actualizarResumenCheckout();
  enviar($('form-checkout'), async (f) => {
    const plan = String(f.get('plan') || '');
    const periodo = String(f.get('periodo') || '');
    const datos = await conToken('/api/cuenta/checkout', { plan, periodo });
    location.assign(datos.url);
  });
  $('btn-portal').addEventListener('click', async () => {
    const boton = $('btn-portal');
    boton.disabled = true;
    $('fac-mensaje').textContent = 'Abriendo el portal de facturación…';
    $('fac-mensaje').className = 'cuenta-estado';
    try {
      const datos = await conToken('/api/cuenta/facturacion/portal');
      location.assign(datos.url);
    } catch (e) {
      if (e.codigo === 'token') { cerrarSesion(); return; }
      $('fac-mensaje').textContent = e.message;
      $('fac-mensaje').className = 'cuenta-estado error';
      boton.disabled = false;
    }
  });

  enviar($('form-perfil'), async (f, form) => {
    await exigirCatalogo();
    const residencia = String(f.get('residencia') || '');
    if (!residencia) throw new Error('Selecciona tu país de residencia.');
    await conToken('/api/cuenta/guardar', {
      nombre: String(f.get('nombre')), empresa: String(f.get('empresa')),
      residencia, provincia: provinciaDe(f), ciudad: String(f.get('ciudad') || ''), origen: String(f.get('origen') || ''),
    });
    $('perfil-pendiente').hidden = true;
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
    });
  } else mostrarAcceso();
})();
