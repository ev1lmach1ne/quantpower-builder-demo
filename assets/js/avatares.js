// Avatar de «Mi cuenta»: colección y selector. La cuenta solo guarda el identificador,
// que debe existir en servidor_licencias/avatares.py y en assets/avatares/<id>.svg.
(() => {
  const PREDETERMINADO = 'monograma';
  const FAMILIAS = [
    { id: 'toro-oso', nombre: 'Toro y oso', avatares: [
      ['toro-bronce', 'Toro de bronce'], ['oso-bronce', 'Oso de bronce'], ['toro-azul', 'Toro azul'], ['oso-azul', 'Oso azul']] },
    { id: 'formulas', nombre: 'Fórmulas', avatares: [
      ['sharpe', 'Sharpe'], ['kelly', 'Kelly'], ['campana-gauss', 'Campana de Gauss'], ['black-scholes', 'Black-Scholes'],
      ['sumatorio', 'Sumatorio'], ['raiz-t', 'Raíz de t']] },
    { id: 'velas', nombre: 'Velas y curvas', avatares: [
      ['tres-velas', 'Tres velas'], ['curva-capital', 'Curva de capital'], ['doji', 'Doji'],
      ['perfil-volumen', 'Perfil de volumen'], ['rotura', 'Rotura'], ['recuperacion', 'Recuperación']] },
    { id: 'personajes', nombre: 'Personajes', avatares: [
      ['analista', 'La analista'], ['quant', 'El quant'], ['buho', 'Búho nocturno'], ['robot', 'Robot algo'],
      ['pulpo', 'Pulpo multiactivo'], ['gata', 'Gata estadística']] },
    { id: 'marca', nombre: 'Marca', avatares: [
      ['monograma', 'Monograma'], ['barras-campana', 'Barras en campana'], ['facetas', 'Facetas'],
      ['canto-de-luz', 'Canto de luz'], ['curva-web', 'Curva de la web'], ['sello-dorado', 'Sello dorado']] },
  ];
  const $ = (id) => document.getElementById(id);
  const boton = $('cuenta-avatar');
  const dialogo = $('dialogo-avatar');
  if (!boton || !dialogo) return;

  const ruta = (id) => `../assets/avatares/${id}.svg?v=1`;
  const familiaDe = (id) => FAMILIAS.find((f) => f.avatares.some(([a]) => a === id));
  const nombreDe = (id) => familiaDe(id).avatares.find(([a]) => a === id)[1];
  const imagen = (id) => Object.assign(document.createElement('img'), { src: ruta(id), alt: '' });

  let guardado = PREDETERMINADO;   // el de la cuenta
  let elegido = PREDETERMINADO;    // el marcado en el selector, aún sin guardar
  let familia = FAMILIAS[0].id;
  let guardar = null;
  let turno = 0;                   // descarta respuestas de una apertura anterior

  const estado = (texto, tipo) => {
    const p = $('avatar-estado');
    p.textContent = texto || '';
    p.className = 'cuenta-estado' + (tipo ? ' ' + tipo : '');
  };

  const pintarPrevia = () => {
    $('avatar-previa').src = ruta(elegido);
    $('avatar-previa-chica').src = ruta(elegido);
    $('avatar-nombre').textContent = nombreDe(elegido);
    $('avatar-familia').textContent = familiaDe(elegido).nombre;
  };

  const pintarRejilla = () => {
    const actual = FAMILIAS.find((f) => f.id === familia);
    $('avatar-rejilla').replaceChildren(...actual.avatares.map(([id, nombre]) => {
      const etiqueta = document.createElement('label');
      etiqueta.className = 'av-op';
      etiqueta.title = nombre;
      const radio = Object.assign(document.createElement('input'), { type: 'radio', name: 'avatar', value: id });
      radio.checked = id === elegido;
      radio.setAttribute('aria-label', nombre);
      radio.addEventListener('change', () => { elegido = id; estado(''); pintarPrevia(); });
      etiqueta.append(radio, imagen(id));
      return etiqueta;
    }));
    $('avatar-rejilla').setAttribute('aria-labelledby', `avatar-tab-${familia}`);
    document.querySelectorAll('#avatar-familias [role="tab"]').forEach((tab) => {
      const activa = tab.dataset.familia === familia;
      tab.setAttribute('aria-selected', activa);
      tab.tabIndex = activa ? 0 : -1;
    });
  };

  FAMILIAS.forEach((f, i) => {
    const tab = Object.assign(document.createElement('button'), {
      type: 'button', id: `avatar-tab-${f.id}`, textContent: f.nombre });
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'avatar-rejilla');
    tab.dataset.familia = f.id;
    const abrirFamilia = () => { familia = f.id; pintarRejilla(); };
    tab.addEventListener('click', abrirFamilia);
    tab.addEventListener('keydown', (ev) => {
      const salto = { ArrowRight: 1, ArrowLeft: -1, Home: -i, End: FAMILIAS.length - 1 - i }[ev.key];
      if (salto === undefined) return;
      ev.preventDefault();
      const destino = FAMILIAS[(i + salto + FAMILIAS.length) % FAMILIAS.length];
      familia = destino.id;
      pintarRejilla();
      $(`avatar-tab-${destino.id}`).focus();
    });
    $('avatar-familias').append(tab);
  });

  const cerrar = () => { if (dialogo.open) dialogo.close(); };

  boton.addEventListener('click', () => {
    turno += 1;
    elegido = guardado;
    familia = familiaDe(elegido).id;
    estado('');
    $('avatar-usar').disabled = false;
    pintarRejilla();
    pintarPrevia();
    dialogo.showModal();
    dialogo.querySelector('input[name="avatar"]:checked')?.focus();
  });
  $('avatar-cerrar').addEventListener('click', cerrar);
  dialogo.addEventListener('click', (ev) => { if (ev.target === dialogo) cerrar(); });   // clic en el velo

  $('form-avatar').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!guardar || $('avatar-usar').disabled) return;
    const nuevo = elegido;
    if (nuevo === guardado) { cerrar(); return; }
    const mio = turno;
    $('avatar-usar').disabled = true;
    estado('Guardando…');
    try {
      await guardar(nuevo);
      guardado = nuevo;
      boton.querySelector('img')?.setAttribute('src', ruta(nuevo));
      if (mio === turno) cerrar();
    } catch (e) {
      if (mio === turno) { estado(e.message, 'error'); $('avatar-usar').disabled = false; }
    }
  });

  window.QPAvatares = {
    alGuardar(funcion) { guardar = funcion; },
    // id undefined: el servidor todavía no conoce los avatares; se deja la inicial.
    pintar(id, correo) {
      const disponible = typeof id === 'string';
      boton.disabled = !disponible;
      boton.classList.toggle('con-avatar', disponible);
      if (!disponible) {
        cerrar();
        boton.textContent = String(correo || 'Q').trim().slice(0, 1).toUpperCase() || 'Q';
        return;
      }
      guardado = familiaDe(id) ? id : PREDETERMINADO;
      const lapiz = document.createElement('i');
      lapiz.textContent = '✎';
      lapiz.setAttribute('aria-hidden', 'true');
      boton.replaceChildren(imagen(guardado), lapiz);
    },
    cerrar() {
      cerrar();
      boton.disabled = true;
      boton.classList.remove('con-avatar');
      boton.textContent = 'Q';
    },
  };
})();
