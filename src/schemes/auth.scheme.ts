import { z } from 'zod';
import { campos, errorDeTipo, objeto } from './comunes.scheme';

// POST /api/auth/registro -> el paciente crea su cuenta
// (no existe un campo "rol": todo registro publico es paciente)
export const registroSchema = objeto({
  nombre: campos.nombre,
  nss: campos.nss,
  curp: campos.curp,
  telefono: campos.telefono,
  username: campos.username,
  password: campos.password,
});

// POST /api/auth/login
export const loginSchema = objeto({
  username: campos.username,
  password: z
    .string({ error: errorDeTipo('password') })
    .min(1, 'password: es requerido')
    .max(72, 'password: maximo 72 caracteres'),
});

export type RegistroDatos = z.infer<typeof registroSchema>;
export type LoginDatos = z.infer<typeof loginSchema>;
