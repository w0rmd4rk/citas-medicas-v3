/*
 * Funciones de seguridad compartidas por las 3 paginas demo.
 *
 * [IMPLEMENTACION 1] Filtrado de entradas en el FRONT:
 *   - validarCampos(): revisa cada campo con las mismas reglas que el backend
 *     antes de enviar nada. Es una primera barrera y da mensajes claros al usuario,
 *     pero se puede saltar; la validacion que protege de verdad esta en el backend.
 *   - escaparHTML(): todo dato que venga del servidor se escapa antes de meterlo
 *     en la pagina, para que un texto como <img onerror=...> se muestre como texto
 *     y no se ejecute (evita XSS).
 *
 * [IMPLEMENTACION 4] Timeout en el FRONT:
 *   - fetchConTimeout(): si el servidor no responde en 5 s, cancela la peticion
 *     (AbortController) y avisa al usuario en lugar de dejarlo esperando.
 */

const TIEMPO_LIMITE_MS = 5000;

const LETRAS = 'A-Za-zÁÉÍÓÚÜÑáéíóúüñ';
const REGLAS = {
  nss:          { patron: /^\d{11}$/, mensaje: 'El NSS debe tener exactamente 11 dígitos.' },
  curp:         { patron: /^[A-Z]{4}\d{6}[HM][A-Z]{5}[A-Z0-9]\d$/, mensaje: 'La CURP no tiene un formato válido (18 caracteres).' },
  telefono:     { patron: /^\d{10}$/, mensaje: 'El teléfono debe tener exactamente 10 dígitos.' },
  nombre:       { patron: new RegExp(`^[${LETRAS}][${LETRAS} .-]{2,79}$`), mensaje: 'El nombre solo acepta letras, espacios, punto y guion (3 a 80).' },
  especialidad: { patron: new RegExp(`^[${LETRAS}][${LETRAS} .-]{2,59}$`), mensaje: 'La especialidad solo acepta letras y espacios (3 a 60).' },
  sintomas:     { patron: new RegExp(`^[${LETRAS}0-9 .,:¿?¡!()%°+/\\n\\r-]{3,500}$`), mensaje: 'Los síntomas tienen caracteres no permitidos (como < > " \' ; = $) o no miden de 3 a 500.' },
  username:     { patron: /^[a-zA-Z0-9._-]{3,30}$/, mensaje: 'El usuario solo acepta letras, números, punto, guion y guion bajo (3 a 30).' },
  password:     { patron: /^.{1,72}$/s, mensaje: 'La contraseña debe tener de 1 a 72 caracteres.' },
  passwordNueva:{ patron: /^.{8,72}$/s, mensaje: 'La contraseña debe tener de 8 a 72 caracteres.' },
  medicoId:     { patron: /^[0-9a-f-]{36}$/i, mensaje: 'Selecciona un médico de la lista.' },
};

// datos: { nombreDeRegla: valor } -> devuelve un arreglo de mensajes de error
function validarCampos(datos) {
  const errores = [];
  for (const [regla, valor] of Object.entries(datos)) {
    if (!REGLAS[regla].patron.test(String(valor ?? ''))) errores.push(REGLAS[regla].mensaje);
  }
  return errores;
}

function escaparHTML(valor) {
  const reemplazos = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(valor ?? '').replace(/[&<>"']/g, (c) => reemplazos[c]);
}

async function fetchConTimeout(url, opciones = {}, ms = TIEMPO_LIMITE_MS) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), ms);
  try {
    return await fetch(url, { ...opciones, signal: control.signal });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`El servidor no respondió en ${ms / 1000} segundos. Intenta de nuevo más tarde.`);
    }
    throw new Error('No se pudo conectar con el servidor.');
  } finally {
    clearTimeout(temporizador);
  }
}

// Convierte la respuesta de error del backend en texto para mostrar
function textoDeError(data, porDefecto) {
  if (!data) return porDefecto;
  return (data.error || porDefecto) + (Array.isArray(data.detalles) ? '\n- ' + data.detalles.join('\n- ') : '');
}
