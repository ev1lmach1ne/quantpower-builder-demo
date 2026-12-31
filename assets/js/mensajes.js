// Mi cuenta → Mensajes: las conversaciones con soporte, las mismas que en el programa.
window.QPMensajes = (() => {
  const $ = (id) => document.getElementById(id);
  const CADA = 15000;
  const ESTADOS = { nuevo: ['Recibido', 'gris'], revision: ['En revisión', 'ambar'], atendido: ['Respondido', 'verde'], archivado: ['Resuelto', 'gris'] };
  let pedir = null, salir = null, casos = [], actual = null, firma = '', reloj = 0, cargando = false, vuelta = 0;
  let envio = null;                      // { caso, id, texto, enCurso }: repetir tras un fallo usa el mismo id
  const borradores = new Map(), rayas = new Map();

  const crear = (etiqueta, texto, clase) => {
    const e = document.createElement(etiqueta);
    if (texto !== undefined) e.textContent = texto;      // nunca HTML: lo escriben personas
    if (clase) e.className = clase;
    return e;
  };
  const uuid = () => {
    if (crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  };
  const momento = (ts) => {
    const f = new Date(ts * 1000), hoy = new Date();
    const dias = Math.round((new Date(hoy).setHours(12, 0, 0, 0) - new Date(f).setHours(12, 0, 0, 0)) / 864e5);
    const hora = f.toLocaleTimeString('es-ES', { hour: 'numeric', minute: '2-digit' });
    if (dias === 0) return `Hoy ${hora}`;
    if (dias === 1) return `Ayer ${hora}`;
    const mismo = f.getFullYear() === hoy.getFullYear();
    const dia = f.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', ...(mismo ? {} : { year: 'numeric' }) });
    return mismo ? `${dia} ${hora}` : dia;
  };
  const corto = (ts) => { const m = momento(ts); return m.startsWith('Hoy') ? m : m.replace(/ \d+:\d+$/, ''); };
  const etiqueta = (estado) => { const [nombre, tono] = ESTADOS[estado] || ESTADOS.nuevo; return crear('span', nombre, `msj-estado ${tono}`); };
  const caso = () => casos.find((c) => c.id === actual);
  const decir = (texto, error) => { $('msj-aviso').textContent = texto; $('msj-aviso').className = 'cuenta-estado' + (error ? ' error' : ''); };
  const visible = () => !$('seccion-mensajes').hidden && !$('vista-cuenta').hidden && !document.hidden;

  const numero = (n) => {
    const e = $('msj-numero');
    e.hidden = !(n > 0);
    e.textContent = n > 9 ? '9+' : String(n || 0);
    if (n > 0) $('tab-mensajes').setAttribute('aria-label', `Mensajes, ${n} sin leer`); else $('tab-mensajes').removeAttribute('aria-label');
  };
  const contar = () => numero(casos.filter((c) => c.sin_leer).length);

  const botones = () => {
    const c = caso();
    $('msj-enviar').disabled = !c || c.estado === 'archivado' || Boolean(envio && envio.enCurso) || !$('msj-texto').value.trim();
  };
  const ajustar = () => { const t = $('msj-texto'); t.style.height = 'auto'; t.style.height = `${Math.min(140, t.scrollHeight + 2)}px`; };

  const pintarLista = () => {
    const foco = document.activeElement?.closest?.('.msj-fila')?.dataset.id;
    $('msj-lista').replaceChildren(...casos.map((c) => {
      const b = crear('button', undefined, 'msj-fila');
      b.type = 'button'; b.dataset.id = c.id;
      b.setAttribute('aria-pressed', String(c.id === actual));
      const abajo = crear('span', undefined, 'msj-fila-pie');
      abajo.append(etiqueta(c.estado), crear('span', corto(c.actualizado)));
      b.append(crear('strong', c.asunto || 'Solicitud'), abajo);
      if (c.sin_leer) { const p = crear('span', undefined, 'msj-punto'); p.setAttribute('role', 'img'); p.setAttribute('aria-label', 'Sin leer'); b.append(p); }
      b.addEventListener('click', () => { if (c.id !== actual) { rayas.delete(actual); actual = c.id; decir(''); } pintar(); });
      return b;
    }));
    if (foco) $('msj-lista').querySelector(`[data-id="${CSS.escape(foco)}"]`)?.focus();
  };

  const burbuja = (m) => {
    const equipo = m.fuente === 'dashboard';
    const fila = crear('div', undefined, `msj-mensaje ${equipo ? 'equipo' : 'yo'}`);
    if (equipo) { const i = crear('img'); i.src = '../assets/images/logo-corporativo.png'; i.alt = ''; i.width = i.height = 30; fila.append(i); }
    const b = crear('div', undefined, 'msj-burbuja');
    if (equipo) b.append(crear('strong', 'Soporte QuantPower'));
    b.append(crear('p', m.cuerpo), crear('small', [momento(m.recibido), m.detalle].filter(Boolean).join(' · ')));
    fila.append(b);
    return fila;
  };

  const pintarChat = () => {
    const c = caso(), zona = $('msj-hilo');
    $('msj-vacio').hidden = Boolean(c); $('msj-chat').hidden = !c;
    if (!c) { firma = ''; return; }
    $('msj-asunto').textContent = c.asunto || 'Solicitud';
    $('msj-abierto').textContent = `Abierto: ${momento(c.creado || c.actualizado).toLowerCase()}`;
    $('msj-estado').replaceChildren(etiqueta(c.estado));
    const t = $('msj-texto'), cerrada = c.estado === 'archivado';
    t.disabled = cerrada;
    t.placeholder = cerrada ? 'Resuelta. Si necesitas algo más, escribe un mensaje nuevo.' : 'Escribe tu respuesta…';
    if (t.value !== (borradores.get(c.id) || '')) { t.value = borradores.get(c.id) || ''; }
    ajustar(); botones();
    if (!rayas.has(c.id) && c.sin_leer) rayas.set(c.id, c.mensajes.find((m) => m.fuente === 'dashboard' && m.id > c.leido_hasta)?.id);
    const raya = rayas.get(c.id);
    const nueva = JSON.stringify([c.id, raya || 0, c.mensajes.map((m) => m.id)]);
    if (nueva !== firma) {
      const abajo = !firma.startsWith(`[${c.id},`) || zona.scrollTop + zona.clientHeight >= zona.scrollHeight - 30;
      firma = nueva;
      zona.replaceChildren(...c.mensajes.flatMap((m) => (m.id === raya ? [crear('div', 'Sin leer', 'msj-raya'), burbuja(m)] : [burbuja(m)])));
      if (abajo) zona.scrollTop = zona.scrollHeight;
    }
    if (c.sin_leer && visible()) {
      const hasta = c.mensajes[c.mensajes.length - 1].id;
      c.sin_leer = 0; c.leido_hasta = hasta;
      contar();
      pedir('/api/cuenta/soporte/leido', { caso_id: c.id, hasta }).catch(() => {});
    }
  };
  const pintar = () => { pintarLista(); pintarChat(); };

  const fallo = (e) => {
    if (e.codigo === 'obsoleta') return true;
    if (e.codigo === 'token') { salir(); return true; }
    return false;
  };
  const cargar = async () => {
    if (!pedir || cargando) return;
    cargando = true;
    const mia = vuelta;
    try {
      const datos = await pedir('/api/cuenta/soporte/conversaciones');
      if (mia !== vuelta) return;
      casos = (datos.conversaciones || []).filter((c) => !c.en_papelera && c.mensajes.length);
      if (!caso()) actual = (casos.find((c) => c.sin_leer) || casos[0] || {}).id ?? null;
      $('msj-cargando').hidden = true;
      contar();
      pintar();
    } catch (e) {
      if (mia === vuelta && !fallo(e)) { $('msj-cargando').hidden = Boolean(casos.length); $('msj-cargando').textContent = e.message; }
    } finally { if (mia === vuelta) cargando = false; }
  };

  const enviar = async () => {
    const c = caso(), texto = $('msj-texto').value.trim(), mia = vuelta;
    if (!c || !texto || c.estado === 'archivado' || (envio && envio.enCurso)) return;
    if (!(envio && envio.caso === c.id && envio.texto === texto)) envio = { caso: c.id, id: uuid(), texto };
    const este = envio;
    este.enCurso = true;
    decir('Enviando…'); botones();
    try {
      const r = await pedir('/api/cuenta/soporte/responder', { caso_id: c.id, mensaje_id: este.id, cuerpo: texto });
      if (mia !== vuelta) return;
      envio = null;
      if ((borradores.get(c.id) || '').trim() === texto) borradores.delete(c.id);
      rayas.delete(c.id);
      const vigente = casos.find((x) => x.id === c.id) || c;
      if (!vigente.mensajes.some((m) => m.id === r.mensaje_interno_id)) {
        const ahora = Math.floor(Date.now() / 1000);
        vigente.mensajes.push({ id: r.mensaje_interno_id || ahora, fuente: 'web', cuerpo: texto, recibido: ahora, detalle: 'enviado desde la web' });
        vigente.actualizado = ahora;
        if (vigente.estado === 'atendido') vigente.estado = 'revision';
      }
      decir('');
      pintar();
      if (actual === c.id) $('msj-hilo').scrollTop = $('msj-hilo').scrollHeight;
    } catch (e) {
      if (mia !== vuelta) return;
      este.enCurso = false;
      if (!fallo(e)) decir(`${e.message} Tu texto se conserva.`, true);
    } finally { botones(); }
  };

  const abrir = () => {                  // al enseñar la pestaña
    clearInterval(reloj);
    cargar();
    reloj = setInterval(() => { if (visible()) cargar(); }, CADA);
  };
  const cerrar = () => clearInterval(reloj);
  const limpiar = () => {                // al cerrar sesión: nada queda para quien entre después
    cerrar();
    vuelta += 1; casos = []; actual = null; firma = ''; envio = null; cargando = false;
    borradores.clear(); rayas.clear(); numero(0);
    $('msj-lista').replaceChildren(); $('msj-hilo').replaceChildren(); $('msj-texto').value = '';
    $('msj-asunto').textContent = ''; $('msj-cargando').hidden = false; $('msj-cargando').textContent = 'Cargando tus mensajes…';
    $('msj-chat').hidden = true; $('msj-vacio').hidden = false;
  };
  const iniciar = (opciones) => {
    ({ pedir, salir } = opciones);
    $('msj-form').addEventListener('submit', (e) => { e.preventDefault(); enviar(); });
    $('msj-texto').addEventListener('input', () => { if (actual !== null) borradores.set(actual, $('msj-texto').value); ajustar(); botones(); });
    $('msj-texto').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(); }
    });
    document.addEventListener('visibilitychange', () => { if (visible()) cargar(); });
  };
  return { iniciar, abrir, cerrar, limpiar, numero };
})();
