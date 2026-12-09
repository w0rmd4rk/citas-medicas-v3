const { workStartHour, workEndHour } = require('../config');
const { appointments } = require('../data/store');

// Fecha de HOY en hora LOCAL (YYYY-MM-DD). No se usa toISOString() porque da la
// fecha en UTC: en Morelia (UTC-6), de las 6 p.m. a la medianoche UTC ya es el
// dia siguiente y el sistema rechazaba citas para hoy o agendaba para manana.
function todayStr() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`; // YYYY-MM-DD
}

const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Valida que una fecha venga en formato YYYY-MM-DD, sea una fecha real,
 * y no sea anterior al dia de hoy. Devuelve null si es valida, o un
 * mensaje de error en caso contrario.
 */
function validarFecha(fecha) {
  if (!FECHA_REGEX.test(fecha)) {
    return 'Fecha invalida, usa el formato YYYY-MM-DD (ej. 2026-09-25)';
  }
  const fechaDate = new Date(`${fecha}T00:00:00`);
  if (Number.isNaN(fechaDate.getTime())) {
    return 'Fecha invalida';
  }
  const hoy = new Date(`${todayStr()}T00:00:00`);
  if (fechaDate < hoy) {
    return 'La fecha no puede ser anterior a hoy';
  }
  return null;
}

function getOccupiedHours(medicoId, fecha) {
  return appointments
    .filter((a) => a.medicoId === medicoId && a.fecha === fecha && a.estado !== 'cancelada')
    .map((a) => a.hora);
}

/**
 * Busca el primer bloque de una hora libre para un medico en una fecha dada,
 * dentro del horario laboral configurado (workStartHour - workEndHour).
 * Si la fecha es hoy, salta las horas que ya pasaron o que estan en curso.
 * Devuelve { fecha, hora } o null si no hay disponibilidad.
 */
function assignSlot(medicoId, fecha = todayStr()) {
  const occupied = new Set(getOccupiedHours(medicoId, fecha));
  // Hora LOCAL actual (no UTC, por la misma razon que todayStr). Solo aplica si la cita es para hoy.
  const horaActual = fecha === todayStr() ? new Date().getHours() : -1;

  for (let h = workStartHour; h < workEndHour; h++) {
    if (h <= horaActual) continue; // esa hora ya paso o esta en curso
    const hora = `${String(h).padStart(2, '0')}:00`;
    if (!occupied.has(hora)) {
      return { fecha, hora };
    }
  }
  return null;
}

module.exports = { assignSlot, todayStr, validarFecha };
