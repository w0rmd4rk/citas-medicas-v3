/*
 * Funciones de fechas (sin base de datos). Las usan los esquemas de Zod.
 */
import { config } from '../config';

export const dosDigitos = (n: number): string => String(n).padStart(2, '0');

// Fecha LOCAL de hoy en formato AAAA-MM-DD.
// (La V2 usaba toISOString(), que da la fecha en UTC: despues de las 6 p.m.
// en Mexico el sistema ya creia que era el dia siguiente.)
export function hoy(): string {
  const d = new Date();
  return `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;
}

export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split('-').map(Number);
  const x = new Date(a, m - 1, d + dias);
  return `${x.getFullYear()}-${dosDigitos(x.getMonth() + 1)}-${dosDigitos(x.getDate())}`;
}

// Revisa que exista en el calendario (rechaza 2026-02-30)
export function esFechaReal(fecha: string): boolean {
  const [a, m, d] = fecha.split('-').map(Number);
  const x = new Date(a, m - 1, d);
  return x.getFullYear() === a && x.getMonth() === m - 1 && x.getDate() === d;
}

export const noEsPasada = (fecha: string): boolean => fecha >= hoy();

export function dentroDeHorario(hora: string): boolean {
  const h = Number(hora.slice(0, 2));
  return h >= config.horaInicio && h < config.horaFin;
}
