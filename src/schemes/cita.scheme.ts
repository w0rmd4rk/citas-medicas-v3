import { z } from 'zod';
import { alMenosUnCampo, campos, objeto } from './comunes.scheme';

// POST /api/pacientes/citas -> los datos personales salen de la cuenta, no del cuerpo
export const citaPacienteSchema = objeto({
  medicoId: campos.id('medicoId'),
  sintomas: campos.sintomas,
  fecha: campos.fecha.optional(), // si no se manda, es hoy; la HORA siempre la asigna el sistema
});

// POST /api/admin/citas -> el admin agenda a mano (si elige la hora).
// Igual que en la V2, el admin puede registrar fechas pasadas (solo formato y fecha real).
export const citaAdminSchema = objeto({
  pacienteId: campos.id('pacienteId'),
  medicoId: campos.id('medicoId'),
  sintomas: campos.sintomas,
  fecha: campos.fechaConsulta,
  hora: campos.hora,
  estado: campos.estado.optional(),
});

// PUT /api/admin/citas/:id -> todos opcionales, pero al menos uno
export const actualizarCitaSchema = objeto({
  pacienteId: campos.id('pacienteId').optional(),
  medicoId: campos.id('medicoId').optional(),
  sintomas: campos.sintomas.optional(),
  fecha: campos.fechaConsulta.optional(),
  hora: campos.hora.optional(),
  estado: campos.estado.optional(),
}).refine(alMenosUnCampo, { message: 'Manda al menos un campo para actualizar' });

// GET /api/medico/citas?fecha=AAAA-MM-DD
export const consultaFechaSchema = objeto({
  fecha: campos.fechaConsulta.optional(),
});

export type CitaPacienteDatos = z.infer<typeof citaPacienteSchema>;
export type CitaAdminDatos = z.infer<typeof citaAdminSchema>;
export type ActualizarCitaDatos = z.infer<typeof actualizarCitaSchema>;
export type ConsultaFechaDatos = z.infer<typeof consultaFechaSchema>;
