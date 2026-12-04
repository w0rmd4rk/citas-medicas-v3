import { z } from 'zod';
import { alMenosUnCampo, campos, objeto } from './comunes.scheme';

// POST /api/admin/medicos
export const crearMedicoSchema = objeto({
  nombre: campos.nombre,
  especialidad: campos.especialidad,
  username: campos.username,
  password: campos.password,
});

// PUT /api/admin/medicos/:id (el username no se cambia)
export const actualizarMedicoSchema = objeto({
  nombre: campos.nombre.optional(),
  especialidad: campos.especialidad.optional(),
  password: campos.password.optional(),
}).refine(alMenosUnCampo, { message: 'Manda al menos un campo para actualizar' });

export type CrearMedicoDatos = z.infer<typeof crearMedicoSchema>;
export type ActualizarMedicoDatos = z.infer<typeof actualizarMedicoSchema>;
