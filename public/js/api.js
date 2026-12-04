/*
 * Utilidades comunes del front.
 * - pedir(): fetch con timeout de 5 s (AbortController) y token JWT.
 * - el():   crea elementos con textContent (nunca innerHTML) -> lo que venga
 *           del servidor se muestra como texto, nunca se ejecuta como HTML (anti XSS).
 * - Validacion previa en el front. OJO: la que protege de verdad es la del
 *   backend con Zod, porque el front se puede saltar con Thunder Client o curl.
 */
'use strict';

const TIEMPO_MAXIMO_MS = 5000;

const Sesion = {
  // sessionStorage: se borra al cerrar la pestana (menos exposicion que localStorage)
  guardar(datos) {
    sessionStorage.setItem('token', datos.token);
    sessionStorage.setItem('rol', datos.rol);
    sessionStorage.setItem('nombre', datos.nombre);
  },
  token: () => sessionStorage.getItem('token'),
  rol: () => sessionStorage.getItem('rol'),
  nombre: () => sessionStorage.getItem('nombre'),
  borrar: () => sessionStorage.clear(),
};

async function pedir(ruta, { metodo = 'GET', cuerpo } = {}) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), TIEMPO_MAXIMO_MS);
  const cabeceras = { Accept: 'application/json' };
  if (cuerpo !== undefined) cabeceras['Content-Type'] = 'application/json';
  if (Sesion.token()) cabeceras.Authorization = `Bearer ${Sesion.token()}`;

  try {
    const r = await fetch(ruta, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
      signal: control.signal,
    });
    const datos = await r.json().catch(() => ({}));
    // Token vencido o sesion cerrada (logout, admin): de regreso al inicio
    if (r.status === 401 && Sesion.token()) {
      Sesion.borrar();
      location.replace('/');
    }
    return { ok: r.ok, status: r.status, datos };
  } catch (e) {
    const error = e.name === 'AbortError'
      ? `El servidor no respondió en ${TIEMPO_MAXIMO_MS / 1000} segundos`
      : 'No se pudo conectar con el servidor';
    return { ok: false, status: 0, datos: { error } };
  } finally {
    clearTimeout(temporizador);
  }
}

function el(etiqueta, atributos = {}, hijos = []) {
  const nodo = document.createElement(etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) {
    if (clave === 'texto') nodo.textContent = valor;
    else if (clave === 'clase') nodo.className = valor;
    else if (typeof valor === 'function') nodo.addEventListener(clave.slice(2).toLowerCase(), valor);
    else nodo.setAttribute(clave, valor);
  }
  for (const hijo of [].concat(hijos)) {
    if (hijo !== null && hijo !== undefined) nodo.append(hijo);
  }
  return nodo;
}

function mostrarMensaje(contenedor, tipo, texto, detalles = []) {
  contenedor.replaceChildren();
  if (!texto) return;
  const caja = el('div', { clase: `mensaje ${tipo}`, role: tipo === 'error' ? 'alert' : 'status', texto });
  if (detalles.length) caja.append(el('ul', {}, detalles.map((d) => el('li', { texto: d }))));
  contenedor.append(caja);
}

function mostrarRespuesta(contenedor, respuesta, textoOk) {
  if (respuesta.ok) mostrarMensaje(contenedor, 'ok', textoOk);
  else mostrarMensaje(contenedor, 'error', respuesta.datos.error || `Error ${respuesta.status}`, respuesta.datos.detalles || []);
}

function tabla(columnas, filas, alVacio = 'No hay registros.') {
  if (!filas.length) return el('p', { clase: 'vacio', texto: alVacio });
  return el('div', { clase: 'tabla-envoltura' }, el('table', {}, [
    el('thead', {}, el('tr', {}, columnas.map((c) => el('th', { scope: 'col', texto: c.titulo })))),
    el('tbody', {}, filas.map((f) => el('tr', {}, columnas.map((c) => {
      const valor = c.celda ? c.celda(f) : f[c.campo];
      return el('td', c.sinCorte ? { clase: 'sin-corte' } : {}, valor instanceof Node ? valor : String(valor ?? ''));
    })))),
  ]));
}

const estadoCelda = (c) => el('span', { clase: `estado estado-${c.estado}`, texto: c.estado });

const fechaCorta = (iso) => (iso ? new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' }) : '');

function hoyLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Mismas listas blancas que el backend
const LETRAS = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
const REGLAS = {
  nombre: [new RegExp(`^[${LETRAS}][${LETRAS} .-]{2,79}$`), 'Nombre: solo letras, espacios, punto y guion (3 a 80).'],
  especialidad: [new RegExp(`^[${LETRAS}][${LETRAS} .-]{2,59}$`), 'Especialidad: solo letras, espacios, punto y guion.'],
  nss: [/^\d{11}$/, 'NSS: deben ser 11 dígitos.'],
  curp: [/^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/, 'CURP: formato inválido.'],
  telefono: [/^\d{10}$/, 'Teléfono: deben ser 10 dígitos.'],
  username: [/^[a-zA-Z0-9._-]{3,30}$/, 'Usuario: letras, números, punto, guion y guion bajo (3 a 30).'],
  sintomas: [new RegExp(`^[${LETRAS}0-9 .,:¿?¡!()%°+/\\n\\r-]{3,500}$`), 'Síntomas: sin < > " \' ; = { } $ ni otros símbolos de código (3 a 500).'],
  password: [/^(?=.*[A-Za-z])(?=.*\d).{8,72}$/, 'Contraseña: mínimo 8 caracteres, con letras y números.'],
};

function validarFront(datos) {
  const errores = [];
  for (const [campo, valor] of Object.entries(datos)) {
    const regla = REGLAS[campo];
    if (regla && !regla[0].test(valor)) errores.push(regla[1]);
  }
  return errores;
}

function datosDeFormulario(formulario) {
  const datos = {};
  for (const [clave, valor] of new FormData(formulario)) {
    const limpio = clave === 'password' ? valor : String(valor).trim();
    if (limpio !== '') datos[clave] = clave === 'curp' ? limpio.toUpperCase() : limpio;
  }
  return datos;
}

// Encabezado comun de las paginas privadas: protege la pagina y arma el boton de salir
function prepararPagina(rolEsperado) {
  if (!Sesion.token() || Sesion.rol() !== rolEsperado) {
    location.replace('/');
    return false;
  }
  document.getElementById('nombre-usuario').textContent = Sesion.nombre();
  document.getElementById('salir').addEventListener('click', async () => {
    await pedir('/api/auth/logout', { metodo: 'POST', cuerpo: {} });
    Sesion.borrar();
    location.replace('/');
  });
  return true;
}
