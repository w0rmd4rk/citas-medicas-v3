const { workStartHour, workEndHour } = require('../config');
const { appointments } = require('../data/store');

function todayStr() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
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
 * Devuelve { fecha, hora } o null si no hay disponibilidad.
 */
function assignSlot(medicoId, fecha = todayStr()) {
  const occupied = new Set(getOccupiedHours(medicoId, fecha));

  for (let h = workStartHour; h < workEndHour; h++) {
    const hora = `${String(h).padStart(2, '0')}:00`;
    if (!occupied.has(hora)) {
      return { fecha, hora };
    }
  }
  return null;
}

module.exports = { assignSlot, todayStr, validarFecha };
