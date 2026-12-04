/*
 * Asignacion automatica de la hora de la cita (bloques de 1 hora).
 */
import { config } from '../config';
import { db } from '../db';
import { dosDigitos, hoy } from './fechas';

/*
 * Busca la primera hora libre del medico en esa fecha.
 * Si la fecha es hoy, se saltan las horas que ya pasaron.
 * Regresa "HH:00" o null si el dia esta lleno.
 */
export function asignarHorario(medicoId: string, fecha: string): string | null {
  const ocupadas = new Set(
    (
      db
        .prepare(
          `SELECT hora FROM citas
           WHERE medico_id = ? AND fecha = ? AND estado <> 'cancelada'`
        )
        .all(medicoId, fecha) as { hora: string }[]
    ).map((fila) => fila.hora)
  );

  const esHoy = fecha === hoy();
  const horaActual = new Date().getHours();

  for (let h = config.horaInicio; h < config.horaFin; h++) {
    if (esHoy && h <= horaActual) continue;
    const hora = `${dosDigitos(h)}:00`;
    if (!ocupadas.has(hora)) return hora;
  }
  return null;
}
